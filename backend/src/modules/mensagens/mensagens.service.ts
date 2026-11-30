import { EventEmitter } from 'node:events';
import type { OutboundMessage, Prisma } from '@prisma/client';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { addDays, toClinicDateTime, todayInClinic, fromClinicDateTime } from '../../lib/time.js';
import { ACTIVE_STATUSES } from '../agenda/agenda.constants.js';
import { agendaEvents, type AppointmentChange } from '../agenda/agenda.events.js';
import { deliverAutomaticMessage, preferredChannel } from '../conversas/conversas.service.js';
import { getClinicProfile } from '../settings/settings.service.js';
import {
  DISPATCH_INTERVAL_MS,
  IMMEDIATE_DELAY_MS,
  MISSED_AFTER_END_MS,
  MISSED_CHECK_INTERVAL_MS,
  MISSED_LOOKBACK_MS,
  QUIET_HOURS,
  REMINDERS,
  type OutboundKind,
  type OutboundStatus,
} from './mensagens.constants.js';
import { renderMessage } from './mensagens.templates.js';

const log = logger.child({ module: 'mensagens' });

/**
 * Mensagens automáticas da clínica.
 *  1. A agenda avisa que uma consulta foi criada/remarcada/cancelada.
 *  2. Este módulo coloca na fila a mensagem imediata + os lembretes (24 h e 2 h antes).
 *  3. A cada poucos segundos, um "despachante" envia o que já está na hora.
 * Tudo fica registrado no banco: dá para ver no painel o que foi enviado, o que está agendado e o que falhou.
 */

const include = { patient: true, appointment: { include: { procedure: true, dentist: true } } } as const;
type OutboundWithRelations = Prisma.OutboundMessageGetPayload<{ include: typeof include }>;

export function serializeOutbound(m: OutboundWithRelations) {
  return {
    id: m.id,
    kind: m.kind as OutboundKind,
    status: m.status as OutboundStatus,
    channel: m.channel,
    content: m.content,
    scheduledFor: m.scheduledFor.toISOString(),
    sentAt: m.sentAt?.toISOString() ?? null,
    error: m.error,
    patient: { id: m.patient.id, name: m.patient.name },
    appointment: m.appointment
      ? {
          id: m.appointment.id,
          ...(({ date, time }) => ({ date, start: time }))(toClinicDateTime(m.appointment.startsAt)),
          procedure: m.appointment.procedure.name,
        }
      : null,
  };
}

export type SerializedOutbound = ReturnType<typeof serializeOutbound>;

/** Avisa as telas (tempo real) quando uma mensagem muda de situação. */
export const outboundEvents = new EventEmitter<{ 'outbound:changed': [SerializedOutbound] }>({ captureRejections: true });

async function publish(id: string) {
  const m = await prisma.outboundMessage.findUnique({ where: { id }, include });
  if (m) outboundEvents.emit('outbound:changed', serializeOutbound(m));
}

// ─── Agendamento das mensagens ───────────────────────────────

type AppointmentForMessage = Prisma.AppointmentGetPayload<{ include: { patient: true; procedure: true; dentist: true } }>;

async function enqueue(appointment: AppointmentForMessage, kind: OutboundKind, scheduledFor: Date) {
  const clinic = await getClinicProfile();
  const content = renderMessage(
    kind,
    {
      patientName: appointment.patient.name,
      procedure: appointment.procedure.name,
      dentist: appointment.dentist.name,
      startsAt: appointment.startsAt,
    },
    clinic,
  );
  const created = await prisma.outboundMessage.create({
    data: { patientId: appointment.patientId, appointmentId: appointment.id, kind, content, scheduledFor },
  });
  await publish(created.id);
}

/** Cancela lembretes ainda não enviados de uma consulta (ao remarcar ou cancelar). */
async function cancelPending(appointmentId: string) {
  const pending = await prisma.outboundMessage.findMany({
    where: { appointmentId, status: 'agendada' },
    select: { id: true },
  });
  if (pending.length === 0) return;
  await prisma.outboundMessage.updateMany({
    where: { id: { in: pending.map((p) => p.id) } },
    data: { status: 'cancelada', error: 'Consulta remarcada ou cancelada antes do envio' },
  });
  await Promise.all(pending.map((p) => publish(p.id)));
}

const IMMEDIATE: Partial<Record<AppointmentChange['action'], OutboundKind>> = {
  created: 'confirmacao',
  rescheduled: 'remarcacao',
  cancelled: 'cancelamento',
};

const hourOf = (when: Date) => Number(toClinicDateTime(when).time.slice(0, 2));

/** Lembrete que cairia de madrugada vai para um horário de gente: 20 h da véspera ou 8 h. */
function reminderTime(when: Date): Date {
  const { date } = toClinicDateTime(when);
  const hour = hourOf(when);
  if (hour >= QUIET_HOURS.start) return fromClinicDateTime(date, QUIET_HOURS.eveningSend);
  if (hour < QUIET_HOURS.end) return fromClinicDateTime(date, QUIET_HOURS.morningSend);
  return when;
}

/** Mensagem de falta: se cairia à noite, sai às 8 h do dia seguinte. */
function followUpTime(when: Date): Date {
  const { date } = toClinicDateTime(when);
  const hour = hourOf(when);
  if (hour >= QUIET_HOURS.start) return fromClinicDateTime(addDays(date, 1), QUIET_HOURS.morningSend);
  if (hour < QUIET_HOURS.end) return fromClinicDateTime(date, QUIET_HOURS.morningSend);
  return when;
}

/** Pergunta ao paciente o que houve e oferece remarcar (uma vez por consulta). */
async function enqueueMissedFollowUp(appointment: AppointmentForMessage) {
  const already = await prisma.outboundMessage.count({ where: { appointmentId: appointment.id, kind: 'falta' } });
  if (already > 0) return;
  await enqueue(appointment, 'falta', followUpTime(new Date(Date.now() + IMMEDIATE_DELAY_MS)));
  log.info({ appointmentId: appointment.id }, 'Mensagem de falta agendada');
}

async function handleAppointmentChange({ action, appointment: summary, silent }: AppointmentChange) {
  if (action === 'missed') {
    // A recepção marcou "Faltou": a Bia fala com o paciente e oferece remarcar.
    const appointment = await prisma.appointment.findUnique({
      where: { id: summary.id },
      include: { patient: true, procedure: true, dentist: true },
    });
    if (appointment && !appointment.isTest) await enqueueMissedFollowUp(appointment);
    return;
  }

  const kind = IMMEDIATE[action];
  if (!kind) return; // ex.: "confirmed" não gera mensagem

  const appointment = await prisma.appointment.findUnique({
    where: { id: summary.id },
    include: { patient: true, procedure: true, dentist: true },
  });
  // Consulta de teste (simulador): nenhuma mensagem automática; a Bia confirma no próprio chat.
  if (!appointment || appointment.isTest) return;

  if (action !== 'created') await cancelPending(appointment.id);
  if (!silent) await enqueue(appointment, kind, new Date(Date.now() + IMMEDIATE_DELAY_MS));

  if (action === 'cancelled') return;

  // Lembretes: só os que ainda fazem sentido (ex.: consulta daqui a 5 h não recebe o de 24 h nem o de 12 h).
  const minimum = Date.now() + 60_000;
  const latest = appointment.startsAt.getTime() - 60 * 60_000; // nunca a menos de 1 h da consulta
  for (const reminder of REMINDERS) {
    const when = reminderTime(new Date(appointment.startsAt.getTime() - reminder.hoursBefore * 3_600_000)).getTime();
    if (when > minimum && when <= latest) await enqueue(appointment, reminder.kind, new Date(when));
  }
  log.info({ appointmentId: appointment.id, action }, 'Mensagens automáticas agendadas');
}

/**
 * Consultas que já terminaram e continuam "agendado/confirmado" (a recepção não marcou
 * Compareceu nem Faltou): o paciente provavelmente não veio. A Bia pergunta e oferece remarcar.
 */
async function followUpMissedAppointments() {
  const now = Date.now();
  const appointments = await prisma.appointment.findMany({
    where: {
      status: { in: ACTIVE_STATUSES },
      isTest: false,
      endsAt: { lte: new Date(now - MISSED_AFTER_END_MS), gte: new Date(now - MISSED_LOOKBACK_MS) },
      outbound: { none: { kind: 'falta' } },
    },
    include: { patient: true, procedure: true, dentist: true },
    take: 20,
  });
  for (const appointment of appointments) await enqueueMissedFollowUp(appointment);
}

// ─── Envio ───────────────────────────────────────────────────

const isReminder = (kind: string) => kind.startsWith('lembrete');

/** Na hora de enviar: a mensagem ainda faz sentido? Devolve o motivo para não enviar, ou `null`. */
function reasonToSkip(kind: string, appointment: { status: string; startsAt: Date } | null): string | null {
  if (!appointment) return 'A consulta não existe mais';
  const started = appointment.startsAt.getTime() <= Date.now();
  if (kind === 'falta') {
    if (!['agendado', 'confirmado', 'faltou'].includes(appointment.status) || !started) {
      return 'A consulta foi realizada, cancelada ou remarcada';
    }
    return null;
  }
  if (!(ACTIVE_STATUSES as string[]).includes(appointment.status) || started) return 'A consulta não está mais ativa';
  if (kind === 'lembrete_12h' && appointment.status === 'confirmado') return 'O paciente já confirmou a presença';
  return null;
}

async function send(message: OutboundMessage) {
  try {
    let content = message.content;

    if (isReminder(message.kind) || message.kind === 'falta') {
      // Confere de novo na hora: a consulta ainda existe e a mensagem ainda faz sentido?
      const appointment = message.appointmentId
        ? await prisma.appointment.findUnique({
            where: { id: message.appointmentId },
            include: { patient: true, procedure: true, dentist: true },
          })
        : null;
      const skip = reasonToSkip(message.kind, appointment);
      if (skip || !appointment) {
        await prisma.outboundMessage.update({
          where: { id: message.id },
          data: { status: 'cancelada', error: skip ?? 'A consulta não existe mais' },
        });
        return;
      }
      // Texto refeito na hora do envio ("hoje", "amanhã", endereço atualizado...).
      content = renderMessage(
        message.kind as OutboundKind,
        {
          patientName: appointment.patient.name,
          procedure: appointment.procedure.name,
          dentist: appointment.dentist.name,
          startsAt: appointment.startsAt,
        },
        await getClinicProfile(),
      );
    }

    const channel = await preferredChannel(message.patientId);
    await deliverAutomaticMessage(message.patientId, content, channel);
    await prisma.outboundMessage.update({
      where: { id: message.id },
      data: { status: 'enviada', sentAt: new Date(), content, channel, error: null },
    });
    log.info({ id: message.id, kind: message.kind }, 'Mensagem automática enviada');
  } catch (err) {
    log.error({ err, id: message.id }, 'Falha ao enviar mensagem automática');
    await prisma.outboundMessage.update({
      where: { id: message.id },
      data: { status: 'falhou', error: err instanceof Error ? err.message.slice(0, 300) : 'Erro desconhecido' },
    });
  } finally {
    await publish(message.id);
  }
}

/** Envia as mensagens cujo horário já chegou. */
async function dispatchDue() {
  const due = await prisma.outboundMessage.findMany({
    where: { status: 'agendada', scheduledFor: { lte: new Date() } },
    orderBy: { scheduledFor: 'asc' },
    take: 20,
  });
  for (const message of due) {
    // "Reserva" a mensagem antes de enviar, para nunca mandar duas vezes.
    const claimed = await prisma.outboundMessage.updateMany({
      where: { id: message.id, status: 'agendada' },
      data: { status: 'enviando' },
    });
    if (claimed.count === 1) await send(message);
  }
}

let timer: NodeJS.Timeout | null = null;
let running = false;

export function startAutomaticMessages() {
  agendaEvents.on('appointment:changed', (change) => {
    handleAppointmentChange(change).catch((err) => log.error({ err }, 'Falha ao agendar mensagens automáticas'));
  });

  // Mensagens que ficaram "enviando" (servidor caiu no meio) voltam para a fila.
  prisma.outboundMessage
    .updateMany({ where: { status: 'enviando' }, data: { status: 'agendada' } })
    .catch((err) => log.error({ err }, 'Falha ao recuperar mensagens pendentes'));

  let lastMissedCheck = 0;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      if (Date.now() - lastMissedCheck >= MISSED_CHECK_INTERVAL_MS) {
        lastMissedCheck = Date.now();
        await followUpMissedAppointments();
      }
      await dispatchDue();
    } catch (err) {
      log.error({ err }, 'Falha no envio de mensagens automáticas');
    } finally {
      running = false;
    }
  };
  timer = setInterval(tick, DISPATCH_INTERVAL_MS);
  void tick();
  log.info('📨 Mensagens automáticas ativas (confirmação, lembrete 24 h antes e aviso de falta)');
}

export function stopAutomaticMessages() {
  if (timer) clearInterval(timer);
}

// ─── Consultas para o painel ─────────────────────────────────

export const LIST_FILTERS = ['todas', 'enviadas', 'agendadas', 'canceladas', 'falhas'] as const;
export type ListFilter = (typeof LIST_FILTERS)[number];

const FILTER_STATUS: Record<ListFilter, string[] | null> = {
  todas: null,
  enviadas: ['enviada'],
  agendadas: ['agendada', 'enviando'],
  canceladas: ['cancelada'],
  falhas: ['falhou'],
};

export async function listOutbound(filter: ListFilter, limit: number) {
  const statuses = FILTER_STATUS[filter];
  const messages = await prisma.outboundMessage.findMany({
    where: statuses ? { status: { in: statuses } } : {},
    // Agendadas: a próxima a sair primeiro. Demais: a mais recente primeiro.
    orderBy: filter === 'agendadas' ? { scheduledFor: 'asc' } : { updatedAt: 'desc' },
    take: limit,
    include,
  });
  return messages.map(serializeOutbound);
}

export async function outboundSummary() {
  const startOfToday = fromClinicDateTime(todayInClinic(), '00:00');
  const [sentToday, scheduled, failed] = await Promise.all([
    prisma.outboundMessage.count({ where: { status: 'enviada', sentAt: { gte: startOfToday } } }),
    prisma.outboundMessage.count({ where: { status: { in: ['agendada', 'enviando'] } } }),
    prisma.outboundMessage.count({ where: { status: 'falhou' } }),
  ]);
  return { sentToday, scheduled, failed };
}
