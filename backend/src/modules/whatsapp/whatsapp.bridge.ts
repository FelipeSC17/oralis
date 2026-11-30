import { whatsappConfig } from '../../config/env.js';
import { evolutionClient } from '../../integrations/evolution/evolution.client.js';
import { logger } from '../../lib/logger.js';
import { MAX_MESSAGE_LENGTH } from '../conversas/conversas.constants.js';
import { receiveWhatsAppMessage, setWhatsAppSender } from '../conversas/conversas.service.js';
import { whatsappEvents } from './whatsapp.events.js';
import type { MessageContentType, NormalizedMessage } from './whatsapp.types.js';

const log = logger.child({ module: 'whatsapp-bridge' });

/** Ao reconectar, o WhatsApp pode reenviar mensagens antigas: a Bia não responde essas. */
const MAX_MESSAGE_AGE_MS = 10 * 60 * 1000;

/** A Bia só lê texto: o resto entra na conversa como aviso, e ela pede para o paciente escrever. */
const MEDIA_LABEL: Partial<Record<MessageContentType, string>> = {
  image: 'uma imagem',
  audio: 'um áudio',
  video: 'um vídeo',
  document: 'um documento',
  sticker: 'uma figurinha',
  location: 'uma localização',
  contact: 'um contato',
};

function contentOf(message: NormalizedMessage): string | null {
  if (message.type === 'reaction') return null;
  if (message.text) return message.text.slice(0, MAX_MESSAGE_LENGTH);
  const media = MEDIA_LABEL[message.type];
  return media ? `[O paciente enviou ${media}, que o sistema não consegue abrir]` : null;
}

// Fila por telefone: mensagens seguidas não criam duas conversas nem saem de ordem.
const queues = new Map<string, Promise<void>>();

function enqueue(phone: string, task: () => Promise<unknown>) {
  const next = (queues.get(phone) ?? Promise.resolve())
    .then(task)
    .then(() => undefined)
    .catch((err) => log.error({ err }, 'Falha ao processar mensagem do WhatsApp'))
    .finally(() => {
      if (queues.get(phone) === next) queues.delete(phone);
    });
  queues.set(phone, next);
}

function handleInbound(message: NormalizedMessage) {
  if (!message.phone) {
    log.warn({ id: message.id }, 'Mensagem ignorada: o WhatsApp não informou o número');
    return;
  }
  if (Date.now() - message.timestamp.getTime() > MAX_MESSAGE_AGE_MS) {
    log.info({ id: message.id }, 'Mensagem antiga ignorada');
    return;
  }
  const content = contentOf(message);
  if (!content) return;
  enqueue(message.phone, () => receiveWhatsAppMessage(message.phone, message.contactName, content));
}

/** Liga o WhatsApp às conversas. Sem a Evolution configurada, nada muda (modo simulador). */
export function startWhatsAppBridge() {
  if (!whatsappConfig) return;
  setWhatsAppSender(async (phone, text) => {
    await evolutionClient.sendText(phone, text);
  });
  whatsappEvents.on('message:received', handleInbound);
}
