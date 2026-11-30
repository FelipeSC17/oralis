import type { Message, Prisma } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { phoneVariants } from '../../lib/text.js';
import { getClinicProfile } from '../settings/settings.service.js';
import { toClinicDateTime } from '../../lib/time.js';
import { HISTORY_LIMIT, type ConversationChannel, type ConversationStatus, type MessageRole } from './conversas.constants.js';
import { conversationEvents } from './conversas.events.js';
import type { StartConversationInput } from './conversas.schemas.js';
import { greeting, provisionalResponder, type Responder } from './responder.js';

const log = logger.child({ module: 'conversas' });

/** Atraso para parecer natural (e mostrar o "digitando..."). */
const TYPING_DELAY_MS = 800;

/**
 * Quem escreve no WhatsApp costuma mandar várias mensagens seguidas ("oi", "tudo bem?", "quanto custa...").
 * A Bia espera este tempo sem mensagem nova e responde tudo de uma vez, numa resposta só.
 */
const REPLY_WAIT_MS = Number(process.env.BIA_REPLY_WAIT_MS ?? 2500);

/** Conversa com a recepção e sem mensagens há este tempo: a mensagem automática devolve para a Bia. */
const IDLE_RETURN_TO_BIA_MS = 2 * 60 * 60 * 1000;

/** Mensagem do paciente igual a uma que a clínica mandou há pouco = eco (outro robô ou encaminhamento). */
const ECHO_WINDOW_MS = 10 * 60 * 1000;

let responder: Responder = provisionalResponder;

/** Troca o "cérebro" da Bia (usado na Etapa 5 para ligar a IA). */
export function setResponder(next: Responder) {
  responder = next;
}

// ─── Formato enviado para as telas ───────────────────────────

export function serializeMessage(m: Message) {
  const { date, time } = toClinicDateTime(m.createdAt);
  return {
    id: m.id,
    conversationId: m.conversationId,
    role: m.role as MessageRole,
    content: m.content,
    createdAt: m.createdAt.toISOString(),
    date,
    time,
  };
}

const conversationInclude = {
  patient: true,
  messages: { orderBy: { createdAt: 'asc' }, take: 200 },
} as const satisfies Prisma.ConversationInclude;

type ConversationWithMessages = Prisma.ConversationGetPayload<{ include: typeof conversationInclude }>;

function serializeConversation(c: ConversationWithMessages) {
  return {
    id: c.id,
    channel: c.channel,
    status: c.status,
    lastMessageAt: c.lastMessageAt.toISOString(),
    patient: { id: c.patient.id, name: c.patient.name, phone: c.patient.phone },
    messages: c.messages.map(serializeMessage),
  };
}

// ─── Leitura ─────────────────────────────────────────────────

export async function getConversation(id: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id }, include: conversationInclude });
  if (!conversation) throw new AppError('Conversa não encontrada', 404);
  return serializeConversation(conversation);
}

/** Conversas mais recentes com a última mensagem (base da central de atendimento). */
export async function listConversations(channel?: ConversationChannel) {
  const conversations = await prisma.conversation.findMany({
    where: channel ? { channel } : {},
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
    include: { patient: true, messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  return conversations.map((c) => ({
    id: c.id,
    channel: c.channel,
    status: c.status,
    lastMessageAt: c.lastMessageAt.toISOString(),
    patient: { id: c.patient.id, name: c.patient.name, phone: c.patient.phone },
    lastMessage: c.messages[0] ? serializeMessage(c.messages[0]) : null,
  }));
}

// ─── Escrita ─────────────────────────────────────────────────

/** Quem entrega no WhatsApp (ligado em whatsapp.bridge.ts quando a Evolution está configurada). */
type WhatsAppSender = (phone: string, text: string) => Promise<void>;
let whatsappSender: WhatsAppSender | null = null;

export function setWhatsAppSender(sender: WhatsAppSender) {
  whatsappSender = sender;
}

const OUTWARD_ROLES: MessageRole[] = ['bia', 'atendente', 'automatica'];

async function deliverToChannel(conversationId: string, content: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, include: { patient: true } });
  if (conversation?.channel !== 'whatsapp') return;
  if (!whatsappSender) throw new AppError('O WhatsApp não está configurado', 503);
  await whatsappSender(conversation.patient.phone, content);
}

async function addMessage(conversationId: string, role: MessageRole, content: string) {
  // Entrega antes de gravar: a tela nunca mostra como enviada uma mensagem que não saiu.
  if (OUTWARD_ROLES.includes(role)) await deliverToChannel(conversationId, content);

  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { conversationId, role, content } }),
    prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } }),
  ]);
  const serialized = serializeMessage(message);
  conversationEvents.emit('message:created', serialized);
  return serialized;
}

/**
 * Abre (ou retoma) a conversa de um paciente. O telefone identifica a pessoa:
 * se ela já conversou antes pelo mesmo canal, continua a mesma conversa.
 */
export async function startConversation(input: StartConversationInput, channel: ConversationChannel = 'simulador') {
  const patient = await prisma.patient.upsert({
    where: { phone: input.phone },
    update: { name: input.name },
    create: { name: input.name, phone: input.phone },
  });

  const existing = await prisma.conversation.findFirst({
    where: { patientId: patient.id, channel, status: { not: 'encerrada' } },
    orderBy: { lastMessageAt: 'desc' },
  });
  if (existing) return getConversation(existing.id);

  const conversation = await prisma.conversation.create({ data: { patientId: patient.id, channel } });
  await addMessage(conversation.id, 'bia', greeting(patient.name, (await getClinicProfile()).name));
  log.info({ id: conversation.id, channel }, 'Nova conversa iniciada');
  return getConversation(conversation.id);
}

/**
 * Entrega uma mensagem automática (confirmação, lembrete...) na conversa do paciente.
 * Se ele ainda não tiver conversa nesse canal (ex.: consulta marcada pela recepção),
 * abre uma — como aconteceria no WhatsApp.
 */
export async function deliverAutomaticMessage(patientId: string, content: string, channel: ConversationChannel = 'simulador') {
  const existing = await prisma.conversation.findFirst({
    where: { patientId, channel, status: { not: 'encerrada' } },
    orderBy: { lastMessageAt: 'desc' },
  });
  const conversation = existing ?? (await prisma.conversation.create({ data: { patientId, channel } }));

  // Lembretes e avisos de falta são da Bia: se a conversa ficou com a recepção e está parada há
  // horas, ela volta para a Bia, que cuida da resposta (confirmar, remarcar...).
  if (conversation.status === 'humano' && Date.now() - conversation.lastMessageAt.getTime() > IDLE_RETURN_TO_BIA_MS) {
    const { count } = await prisma.conversation.updateMany({ where: { id: conversation.id, status: 'humano' }, data: { status: 'bia' } });
    if (count === 1) {
      conversationEvents.emit('status:changed', { conversationId: conversation.id, status: 'bia' });
      await addMessage(conversation.id, 'sistema', 'A Bia voltou ao atendimento para cuidar da mensagem automática.');
    }
  }

  await addMessage(conversation.id, 'automatica', content);
  return conversation.id;
}

// Espera curta por conversa: cada mensagem nova reinicia o relógio; quando ele termina,
// a resposta entra na fila (uma de cada vez, na ordem).
const pendingReplies = new Map<string, NodeJS.Timeout>();
const replyQueues = new Map<string, Promise<void>>();

function scheduleReply(conversationId: string) {
  clearTimeout(pendingReplies.get(conversationId));
  pendingReplies.set(
    conversationId,
    setTimeout(() => {
      pendingReplies.delete(conversationId);
      queueReply(conversationId);
    }, REPLY_WAIT_MS),
  );
}

/** A Bia sai da conversa e a recepção assume (só quando o paciente pede para falar com uma pessoa). */
async function handOffToReception(conversationId: string, notice: string) {
  const { count } = await prisma.conversation.updateMany({ where: { id: conversationId, status: 'bia' }, data: { status: 'humano' } });
  if (count === 0) return;
  conversationEvents.emit('status:changed', { conversationId, status: 'humano' });
  await addMessage(conversationId, 'sistema', notice);
  log.info({ id: conversationId }, 'Bia passou a conversa para a recepção');
}

function queueReply(conversationId: string) {
  const previous = replyQueues.get(conversationId) ?? Promise.resolve();
  const next = previous
    .then(() => generateReply(conversationId))
    .catch((err) => log.error({ err, conversationId }, 'Falha ao gerar resposta da Bia'))
    .finally(() => {
      if (replyQueues.get(conversationId) === next) replyQueues.delete(conversationId);
    });
  replyQueues.set(conversationId, next);
}

/**
 * Conversa pronta para a Bia responder, ou `null` se ela não deve responder agora
 * (a recepção assumiu, ou a última fala já não é do paciente).
 */
async function loadForReply(conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { patient: true, messages: { orderBy: { createdAt: 'desc' }, take: HISTORY_LIMIT } },
  });
  if (!conversation || conversation.status !== 'bia') return null;
  // Só responde se a última fala for do paciente: nunca responde duas vezes nem a si mesma.
  const lastSpoken = conversation.messages.find((m) => m.role !== 'sistema');
  return lastSpoken?.role === 'paciente' ? conversation : null;
}

/**
 * Limpa a resposta da IA antes de ir ao paciente: corta tudo a partir de um rótulo interno do histórico
 * (a IA inventando uma "mensagem automática" ou "da recepção") e tira rótulos soltos no começo.
 */
export function cleanReply(text: string): string {
  const cut = text.split(/\n?\s*\[Mensagem (?:automática da clínica|da recepção)\]/i);
  const first = cut[0]?.trim() ?? '';
  return (first || (cut[1] ?? '').trim()).replace(/^\[[^\]]{3,40}\]\s*/, '').trim();
}

/** "Quero falar com uma pessoa / atendente / recepcionista / humano": pedido explícito do paciente. */
export function asksForHuman(text: string): boolean {
  const t = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return /\b(falar|conversar|atendimento|atender|chamar?|passa|transfer\w*)\b.{0,25}\b(pessoa|humano|humana|atendente|recepcionista|recepcao|alguem|gente de verdade|funcionari[oa])\b/.test(t)
    || /\b(quero|prefiro|pode|manda|chama)\b.{0,15}\b(um|uma)?\s*(atendente|humano|recepcionista)\b/.test(t);
}

/** Se a IA não responder, a Bia tenta de novo depois destas esperas (o paciente só vê "digitando..."). */
const RETRY_DELAYS_MS = [10_000, 25_000, 60_000];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateReply(conversationId: string) {
  let conversation = await loadForReply(conversationId);
  if (!conversation) return;

  // A Bia só passa a conversa para a recepção quando o paciente pede (ferramenta chamar_recepcao).
  let handoffReason: string | null = null;

  conversationEvents.emit('typing', { conversationId, typing: true });
  try {
    const ask = (c: NonNullable<typeof conversation>) =>
      responder.reply({
        conversationId,
        patient: { id: c.patient.id, name: c.patient.name, phone: c.patient.phone },
        history: [...c.messages].reverse().map((m) => ({ role: m.role as MessageRole, content: m.content })),
        test: c.channel === 'simulador',
        requestHandoff: (reason) => {
          handoffReason = reason?.trim() || 'o paciente pediu para falar com uma pessoa';
        },
      });

    let [reply] = await Promise.all([ask(conversation), sleep(TYPING_DELAY_MS)]);
    // A IA não respondeu: tenta de novo em silêncio, como alguém que demora um pouco para digitar.
    for (const delay of RETRY_DELAYS_MS) {
      if (typeof reply === 'string' || !reply.failed) break;
      log.warn({ id: conversationId, delay }, 'IA sem resposta; a Bia tenta de novo');
      await sleep(delay);
      conversation = await loadForReply(conversationId);
      if (!conversation) return; // a recepção assumiu ou alguém já respondeu
      reply = await ask(conversation);
    }
    // A IA não respondeu nem tentando de novo: nada vai ao paciente; a recepção é avisada no painel.
    if (typeof reply !== 'string') {
      log.error({ id: conversationId }, 'A Bia ficou sem resposta da IA');
      await addMessage(conversationId, 'sistema', 'A Bia não conseguiu responder esta mensagem (a IA não respondeu). Se quiser, assuma e responda o paciente.');
      return;
    }
    // A IA às vezes imita os rótulos internos do histórico ("[Mensagem automática da clínica]"): o paciente nunca vê isso.
    const text = cleanReply(reply);
    if (!text) return;
    // Reforço: pedido claro para falar com uma pessoa passa para a recepção mesmo que a IA esqueça da ferramenta.
    const lastPatient = conversation.messages.find((m) => m.role === 'paciente')?.content ?? '';
    if (!handoffReason && asksForHuman(lastPatient)) handoffReason = 'o paciente pediu para falar com uma pessoa';
    // Sem IA, a mesma resposta não é repetida a cada mensagem do paciente.
    const lastBia = conversation.messages.find((m) => m.role === 'bia');
    if (lastBia?.content === text && text.includes('Recebi sua mensagem')) return;
    // A recepção pode ter assumido enquanto a IA pensava: a resposta é descartada.
    const current = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { status: true } });
    if (current?.status === 'bia') {
      try {
        await addMessage(conversationId, 'bia', text);
      } catch (err) {
        log.error({ err, conversationId }, 'Resposta da Bia não foi entregue');
        await addMessage(conversationId, 'sistema', 'A resposta da Bia não foi entregue no WhatsApp.');
      }
      if (handoffReason) {
        await handOffToReception(conversationId, `O paciente pediu para falar com uma pessoa da equipe (${handoffReason}). Responda por aqui.`);
      }
    }
  } finally {
    conversationEvents.emit('typing', { conversationId, typing: false });
  }
}

/** Mensagem do paciente: grava, publica e agenda a resposta da Bia (se ela estiver no comando). */
export async function receivePatientMessage(conversationId: string, content: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conversation) throw new AppError('Conversa não encontrada', 404);
  if (conversation.status === 'encerrada') throw new AppError('Esta conversa foi encerrada', 422);

  const message = await addMessage(conversationId, 'paciente', content);
  if (conversation.status === 'bia') scheduleReply(conversationId);
  return message;
}

/** "Falar como paciente" no simulador: nunca escreve numa conversa real do WhatsApp. */
export async function receiveSimulatorMessage(conversationId: string, content: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { channel: true } });
  if (!conversation) throw new AppError('Conversa não encontrada', 404);
  if (conversation.channel !== 'simulador') throw new AppError('Só dá para falar como paciente nas conversas de teste', 403);
  return receivePatientMessage(conversationId, content);
}

// ─── WhatsApp ────────────────────────────────────────────────

/**
 * Mensagem que chegou pelo WhatsApp. Sem saudação pronta: a própria Bia se apresenta ao
 * responder. Paciente já cadastrado mantém o nome do cadastro, não o apelido do WhatsApp.
 */
export async function receiveWhatsAppMessage(phone: string, contactName: string | null, content: string) {
  const patient =
    (await prisma.patient.findFirst({ where: { phone: { in: phoneVariants(phone) } } })) ??
    (await prisma.patient.create({ data: { phone, name: contactName ?? 'Paciente do WhatsApp' } }));

  const existing = await prisma.conversation.findFirst({
    where: { patientId: patient.id, channel: 'whatsapp', status: { not: 'encerrada' } },
    orderBy: { lastMessageAt: 'desc' },
  });

  // Eco: o "paciente" devolveu exatamente o que a clínica acabou de mandar (outro robô, encaminhamento).
  // Responder isso faria a Bia conversar com ela mesma.
  if (existing) {
    const echo = await prisma.message.findFirst({
      where: {
        conversationId: existing.id,
        role: { in: OUTWARD_ROLES },
        content: content.trim(),
        createdAt: { gt: new Date(Date.now() - ECHO_WINDOW_MS) },
      },
      select: { id: true },
    });
    if (echo) {
      log.warn({ id: existing.id }, 'Mensagem ignorada: é cópia de uma resposta da clínica');
      return null;
    }
  }

  const conversation = existing ?? (await prisma.conversation.create({ data: { patientId: patient.id, channel: 'whatsapp' } }));
  return receivePatientMessage(conversation.id, content);
}

/**
 * Mensagens automáticas só vão pelo WhatsApp para quem já falou com a clínica por lá.
 * Assim, um número de exemplo ou digitado errado nunca recebe mensagem de verdade.
 */
export async function preferredChannel(patientId: string): Promise<ConversationChannel> {
  if (!whatsappSender) return 'simulador';
  const conversation = await prisma.conversation.findFirst({ where: { patientId, channel: 'whatsapp' }, select: { id: true } });
  return conversation ? 'whatsapp' : 'simulador';
}

// ─── Central de atendimento ──────────────────────────────────

const STATUS_CHANGES = {
  assumir: { from: ['bia'], to: 'humano', notice: 'A recepção assumiu o atendimento.' },
  devolver: { from: ['humano'], to: 'bia', notice: 'A Bia voltou ao atendimento.' },
  encerrar: { from: ['bia', 'humano'], to: 'encerrada', notice: 'Atendimento encerrado.' },
} as const satisfies Record<string, { from: ConversationStatus[]; to: ConversationStatus; notice: string }>;

export type StatusChange = keyof typeof STATUS_CHANGES;

/** Troca quem responde a conversa. Duas telas ao mesmo tempo: só a primeira consegue. */
export async function changeConversationStatus(conversationId: string, change: StatusChange) {
  const { from, to, notice } = STATUS_CHANGES[change];
  const { count } = await prisma.conversation.updateMany({
    where: { id: conversationId, status: { in: [...from] } },
    data: { status: to },
  });
  if (count === 0) {
    await getConversation(conversationId); // 404 se ela não existir
    throw new AppError('Esta conversa já mudou de situação. Atualize a tela.', 409);
  }

  conversationEvents.emit('status:changed', { conversationId, status: to });
  await addMessage(conversationId, 'sistema', notice);
  log.info({ id: conversationId, change }, 'Situação da conversa alterada');

  // Se o paciente ficou sem resposta, a Bia responde ao voltar.
  if (to === 'bia') {
    const last = await prisma.message.findFirst({
      where: { conversationId, role: { notIn: ['sistema', 'automatica'] } },
      orderBy: { createdAt: 'desc' },
    });
    if (last?.role === 'paciente') scheduleReply(conversationId);
  }
  return getConversation(conversationId);
}

/** Resposta da recepção: só vale depois de assumir a conversa. */
export async function sendAttendantMessage(conversationId: string, content: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!conversation) throw new AppError('Conversa não encontrada', 404);
  if (conversation.status !== 'humano') throw new AppError('Assuma a conversa antes de responder', 422);
  return addMessage(conversationId, 'atendente', content);
}
