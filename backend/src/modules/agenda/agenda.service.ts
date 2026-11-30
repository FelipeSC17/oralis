import type { BusinessHour, Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  addDays,
  fromClinicDateTime,
  minutesToTime,
  startOfWeek,
  timeToMinutes,
  toClinicDateTime,
  todayInClinic,
  weekdayOf,
} from '../../lib/time.js';
import { ACTIVE_STATUSES, SLOT_MINUTES } from './agenda.constants.js';
import { getSettings } from '../settings/settings.service.js';
import { agendaEvents, type AppointmentChangeAction } from './agenda.events.js';
import type { CreateAppointmentInput, RescheduleInput } from './agenda.schemas.js';

/**
 * Regras da agenda da clínica. Este serviço é a ÚNICA porta de entrada para
 * criar, remarcar e cancelar consultas: a tela da recepção usa hoje e a Bia
 * vai usar as mesmas funções na Etapa 5, então as regras valem para as duas.
 */

type Tx = Prisma.TransactionClient;

const appointmentInclude = { patient: true, dentist: true, procedure: true } as const;
type AppointmentWithRelations = Prisma.AppointmentGetPayload<{ include: typeof appointmentInclude }>;

export function serializeAppointment(a: AppointmentWithRelations) {
  const start = toClinicDateTime(a.startsAt);
  return {
    id: a.id,
    status: a.status,
    source: a.source,
    isTest: a.isTest,
    notes: a.notes,
    startsAt: a.startsAt.toISOString(),
    endsAt: a.endsAt.toISOString(),
    date: start.date,
    start: start.time,
    end: toClinicDateTime(a.endsAt).time,
    patient: { id: a.patient.id, name: a.patient.name, phone: a.patient.phone },
    dentist: { id: a.dentist.id, name: a.dentist.name, color: a.dentist.color },
    procedure: {
      id: a.procedure.id,
      name: a.procedure.name,
      durationMinutes: a.procedure.durationMinutes,
    },
  };
}

function serializeHours(h: BusinessHour | undefined | null) {
  return h ? { opensAt: h.opensAt, closesAt: h.closesAt, breakStart: h.breakStart, breakEnd: h.breakEnd } : null;
}

/** Publica a mudança (só depois que a transação foi gravada no banco). */
function publish(action: AppointmentChangeAction, appointment: AppointmentWithRelations, options: { silent?: boolean } = {}) {
  const serialized = serializeAppointment(appointment);
  agendaEvents.emit('appointment:changed', { action, appointment: serialized, silent: options.silent });
  return serialized;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/** Verifica se [início, fim) cabe no expediente e não invade o intervalo de almoço. */
function fitsBusinessHours(hours: BusinessHour, startMin: number, endMin: number): boolean {
  if (startMin < timeToMinutes(hours.opensAt) || endMin > timeToMinutes(hours.closesAt)) return false;
  if (hours.breakStart && hours.breakEnd) {
    return !overlaps(startMin, endMin, timeToMinutes(hours.breakStart), timeToMinutes(hours.breakEnd));
  }
  return true;
}

function minutesNowInClinic(): number {
  return timeToMinutes(toClinicDateTime(new Date()).time);
}

// ─── Consultas de leitura ────────────────────────────────────

export async function getClinicInfo() {
  const [procedures, dentists, hours] = await Promise.all([
    prisma.procedure.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    prisma.dentist.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    prisma.businessHour.findMany({ orderBy: { weekday: 'asc' } }),
  ]);

  return {
    name: (await getSettings()).name,
    timezone: env.CLINIC_TIMEZONE,
    today: todayInClinic(),
    procedures: procedures.map(({ id, slug, name, description, durationMinutes, priceCents, priceFrom }) => ({
      id,
      slug,
      name,
      description,
      durationMinutes,
      priceCents,
      priceFrom,
    })),
    dentists: dentists.map(({ id, name, specialty, color }) => ({ id, name, specialty, color })),
    hours: hours.map((h) => ({ weekday: h.weekday, ...serializeHours(h)! })),
  };
}

/** Consultas ativas da semana (segunda a domingo) que contém a data informada. */
export async function getWeek(referenceDate?: string) {
  const today = todayInClinic();
  const weekStart = startOfWeek(referenceDate ?? today);
  const weekEnd = addDays(weekStart, 7);

  const [hours, appointments] = await Promise.all([
    prisma.businessHour.findMany(),
    prisma.appointment.findMany({
      where: {
        startsAt: { gte: fromClinicDateTime(weekStart, '00:00'), lt: fromClinicDateTime(weekEnd, '00:00') },
        status: { not: 'cancelado' },
      },
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
    }),
  ]);

  const hoursByWeekday = new Map(hours.map((h) => [h.weekday, h]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const weekday = weekdayOf(date);
    return { date, weekday, hours: serializeHours(hoursByWeekday.get(weekday)) };
  });

  return { weekStart, today, days, appointments: appointments.map(serializeAppointment) };
}

/** Próximas consultas ativas de um paciente (para a Bia remarcar ou cancelar). */
export async function listUpcomingForPatient(patientId: string) {
  const appointments = await prisma.appointment.findMany({
    where: { patientId, status: { in: ACTIVE_STATUSES }, startsAt: { gte: new Date() } },
    include: appointmentInclude,
    orderBy: { startsAt: 'asc' },
    take: 10,
  });
  return appointments.map(serializeAppointment);
}

/**
 * Consultas dos últimos 7 dias em que o paciente não veio: marcadas como falta, ou que passaram
 * sem a recepção marcar comparecimento. A Bia usa para remarcar depois do aviso de falta.
 */
export async function listRecentMissedForPatient(patientId: string) {
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: {
      patientId,
      startsAt: { gte: new Date(now.getTime() - 7 * 24 * 3_600_000), lt: now },
      status: { in: ['faltou', ...ACTIVE_STATUSES] },
    },
    include: appointmentInclude,
    orderBy: { startsAt: 'desc' },
    take: 5,
  });
  return appointments.map(serializeAppointment);
}

/** Dono de uma consulta (para garantir que um paciente só mexa nas próprias consultas). */
export async function getAppointmentPatientId(id: string): Promise<string | null> {
  const appointment = await prisma.appointment.findUnique({ where: { id }, select: { patientId: true } });
  return appointment?.patientId ?? null;
}

/** Horários livres de um dia para um procedimento (opcionalmente de um dentista). */
export async function getAvailability(params: {
  date: string;
  procedureId: string;
  dentistId?: string;
  ignoreAppointmentId?: string;
}) {
  const procedure = await prisma.procedure.findFirst({ where: { id: params.procedureId, active: true } });
  if (!procedure) throw new AppError('Procedimento não encontrado', 404);

  const hours = await prisma.businessHour.findUnique({ where: { weekday: weekdayOf(params.date) } });
  const today = todayInClinic();
  if (!hours || params.date < today) return { date: params.date, closed: !hours, slots: [] };

  const dentists = await prisma.dentist.findMany({
    where: { active: true, ...(params.dentistId && { id: params.dentistId }) },
    select: { id: true },
  });

  const booked = await prisma.appointment.findMany({
    where: {
      dentistId: { in: dentists.map((d) => d.id) },
      status: { in: ACTIVE_STATUSES },
      ...(params.ignoreAppointmentId && { id: { not: params.ignoreAppointmentId } }),
      startsAt: {
        gte: fromClinicDateTime(params.date, '00:00'),
        lt: fromClinicDateTime(addDays(params.date, 1), '00:00'),
      },
    },
    select: { dentistId: true, startsAt: true, endsAt: true },
  });
  const bookedMinutes = booked.map((b) => ({
    dentistId: b.dentistId,
    start: timeToMinutes(toClinicDateTime(b.startsAt).time),
    end: timeToMinutes(toClinicDateTime(b.endsAt).time),
  }));

  const nowMin = params.date === today ? minutesNowInClinic() : -1;
  const slots: { time: string; dentistIds: string[] }[] = [];

  for (let start = timeToMinutes(hours.opensAt); start < timeToMinutes(hours.closesAt); start += SLOT_MINUTES) {
    const end = start + procedure.durationMinutes;
    if (start <= nowMin || !fitsBusinessHours(hours, start, end)) continue;

    const free = dentists
      .filter((d) => !bookedMinutes.some((b) => b.dentistId === d.id && overlaps(start, end, b.start, b.end)))
      .map((d) => d.id);
    if (free.length > 0) slots.push({ time: minutesToTime(start), dentistIds: free });
  }

  return { date: params.date, closed: false, slots };
}

// ─── Regras de escrita ───────────────────────────────────────

/** Lança erro se o horário não puder ser usado. Roda dentro da transação para evitar marcação dupla. */
async function assertSlotAvailable(
  tx: Tx,
  params: { date: string; time: string; durationMinutes: number; dentistId: string; ignoreAppointmentId?: string },
) {
  const startMin = timeToMinutes(params.time);
  const endMin = startMin + params.durationMinutes;

  const hours = await tx.businessHour.findUnique({ where: { weekday: weekdayOf(params.date) } });
  if (!hours) throw new AppError('A clínica não abre neste dia', 422);
  if (!fitsBusinessHours(hours, startMin, endMin)) {
    throw new AppError('Horário fora do expediente da clínica (ou no intervalo de almoço)', 422);
  }

  const today = todayInClinic();
  if (params.date < today || (params.date === today && startMin <= minutesNowInClinic())) {
    throw new AppError('Não é possível agendar em um horário que já passou', 422);
  }

  const startsAt = fromClinicDateTime(params.date, params.time);
  const endsAt = new Date(startsAt.getTime() + params.durationMinutes * 60_000);

  // Trava a agenda deste dentista até o fim da transação: se a Bia e a recepção tentarem o mesmo
  // horário no mesmo instante, a segunda espera a primeira e então vê o conflito.
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "dentists" WHERE id = ${params.dentistId} FOR UPDATE`;
  // Se a trava não achar o dentista, não dá para garantir horário único: melhor recusar do que marcar duas vezes.
  if (locked.length === 0) throw new AppError('Dentista não encontrado', 404);

  const conflict = await tx.appointment.findFirst({
    where: {
      dentistId: params.dentistId,
      status: { in: ACTIVE_STATUSES },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(params.ignoreAppointmentId && { id: { not: params.ignoreAppointmentId } }),
    },
  });
  if (conflict) throw new AppError('Este horário já está ocupado para o dentista escolhido', 409);

  return { startsAt, endsAt };
}

async function findActiveDentist(tx: Tx, id: string) {
  const dentist = await tx.dentist.findFirst({ where: { id, active: true } });
  if (!dentist) throw new AppError('Dentista não encontrado', 404);
  return dentist;
}

/** `isTest`: marcada pela Bia no simulador (nunca vem da tela da recepção). */
export async function createAppointment(input: CreateAppointmentInput & { isTest?: boolean }) {
  const created = await prisma.$transaction(async (tx) => {
    const procedure = await tx.procedure.findFirst({ where: { id: input.procedureId, active: true } });
    if (!procedure) throw new AppError('Procedimento não encontrado', 404);
    await findActiveDentist(tx, input.dentistId);

    const { startsAt, endsAt } = await assertSlotAvailable(tx, {
      date: input.date,
      time: input.time,
      durationMinutes: procedure.durationMinutes,
      dentistId: input.dentistId,
    });

    // O telefone identifica o paciente: se já existe, atualiza o nome.
    const patient = await tx.patient.upsert({
      where: { phone: input.patientPhone },
      update: { name: input.patientName },
      create: { name: input.patientName, phone: input.patientPhone },
    });

    return tx.appointment.create({
      data: {
        patientId: patient.id,
        dentistId: input.dentistId,
        procedureId: procedure.id,
        startsAt,
        endsAt,
        source: input.source,
        isTest: input.isTest ?? false,
        notes: input.notes,
      },
      include: appointmentInclude,
    });
  });

  return publish('created', created);
}

const INACTIVE_LABELS: Record<string, string> = {
  cancelado: 'foi cancelada',
  concluido: 'já foi concluída',
  faltou: 'foi marcada como falta',
};

async function findActiveAppointment(tx: Tx, id: string) {
  const appointment = await tx.appointment.findUnique({ where: { id }, include: { procedure: true } });
  if (!appointment) throw new AppError('Consulta não encontrada', 404);
  if (!ACTIVE_STATUSES.includes(appointment.status as (typeof ACTIVE_STATUSES)[number])) {
    const label = INACTIVE_LABELS[appointment.status] ?? `está "${appointment.status}"`;
    throw new AppError(`Esta consulta ${label} e não pode ser alterada`, 422);
  }
  return appointment;
}

export async function rescheduleAppointment(id: string, input: RescheduleInput) {
  const updated = await prisma.$transaction(async (tx) => {
    const appointment = await findActiveAppointment(tx, id);
    const dentistId = input.dentistId ?? appointment.dentistId;
    await findActiveDentist(tx, dentistId);

    const { startsAt, endsAt } = await assertSlotAvailable(tx, {
      date: input.date,
      time: input.time,
      durationMinutes: appointment.procedure.durationMinutes,
      dentistId,
      ignoreAppointmentId: id,
    });

    // Remarcar volta o status para "agendado" (precisa de nova confirmação).
    return tx.appointment.update({
      where: { id },
      data: { startsAt, endsAt, dentistId, status: 'agendado' },
      include: appointmentInclude,
    });
  });

  return publish('rescheduled', updated);
}

/** Paciente confirmou presença (respondendo ao lembrete ou pela recepção). */
export async function confirmAppointment(id: string) {
  const confirmed = await prisma.$transaction(async (tx) => {
    const appointment = await findActiveAppointment(tx, id);
    if (appointment.startsAt.getTime() <= Date.now()) {
      throw new AppError('Esta consulta já passou e não pode mais ser confirmada', 422);
    }
    return tx.appointment.update({ where: { id }, data: { status: 'confirmado' }, include: appointmentInclude });
  });

  return publish('confirmed', confirmed);
}

/** Recepção registra se o paciente compareceu (consulta realizada) ou faltou. */
export async function markAttendance(id: string, attended: boolean) {
  const updated = await prisma.$transaction(async (tx) => {
    const appointment = await findActiveAppointment(tx, id);
    if (appointment.startsAt.getTime() > Date.now()) {
      throw new AppError('Só dá para registrar comparecimento depois do horário da consulta', 422);
    }
    return tx.appointment.update({
      where: { id },
      data: { status: attended ? 'concluido' : 'faltou' },
      include: appointmentInclude,
    });
  });

  return publish(attended ? 'attended' : 'missed', updated);
}

/** `silent`: a Bia desmarcou durante a conversa e já avisou o paciente (sem mensagem automática). */
export async function cancelAppointment(id: string, reason?: string, options: { silent?: boolean } = {}) {
  const cancelled = await prisma.$transaction(async (tx) => {
    await findActiveAppointment(tx, id);
    return tx.appointment.update({
      where: { id },
      data: { status: 'cancelado', cancelReason: reason },
      include: appointmentInclude,
    });
  });

  return publish('cancelled', cancelled, options);
}
