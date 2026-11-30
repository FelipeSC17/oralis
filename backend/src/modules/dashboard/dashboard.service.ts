import { prisma } from '../../lib/prisma.js';
import { addDays, fromClinicDateTime, todayInClinic } from '../../lib/time.js';

/**
 * Indicadores do dashboard, calculados a partir das conversas e da agenda.
 *
 * Definições (período = últimos N dias, contando hoje):
 *  • Lead: pessoa que iniciou conversa com a clínica no período.
 *  • Respondeu: o lead mandou pelo menos uma mensagem (não só abriu a conversa).
 *  • Agendou: o lead tem consulta marcada (não cancelada) criada no período.
 *  • Venda: o lead realizou (compareceu) um procedimento pago.
 * A variação compara com o período anterior de mesmo tamanho.
 */

export const PERIODS = [7, 30, 90] as const;
export type PeriodDays = (typeof PERIODS)[number];

interface Range {
  from: Date;
  to: Date;
}

function rangeFor(days: number, offsetPeriods = 0): Range {
  const today = todayInClinic();
  const end = addDays(today, 1 - offsetPeriods * days);
  return { from: fromClinicDateTime(addDays(end, -days), '00:00'), to: fromClinicDateTime(end, '00:00') };
}

async function computePeriod({ from, to }: Range) {
  // Leads: conversas iniciadas no período (uma pessoa conta uma vez). Conversas que só
  // existem para entregar uma mensagem automática (consulta marcada pela recepção) não contam.
  const conversations = await prisma.conversation.findMany({
    // Conversas do simulador ("Testar a Bia") não são pacientes de verdade.
    where: { createdAt: { gte: from, lt: to }, channel: { not: 'simulador' }, messages: { some: { role: { in: ['paciente', 'bia'] } } } },
    select: { patientId: true, messages: { where: { role: 'paciente' }, select: { id: true }, take: 1 } },
  });
  const leadIds = new Set(conversations.map((c) => c.patientId));
  const respondedIds = new Set(conversations.filter((c) => c.messages.length > 0).map((c) => c.patientId));
  const leadList = [...leadIds];

  const [scheduled, sales, bookings] = await Promise.all([
    prisma.appointment.findMany({
      where: { patientId: { in: leadList }, createdAt: { gte: from, lt: to }, status: { not: 'cancelado' }, isTest: false },
      select: { patientId: true },
    }),
    prisma.appointment.findMany({
      where: { patientId: { in: leadList }, status: 'concluido', isTest: false, procedure: { priceCents: { gt: 0 } }, startsAt: { gte: from } },
      select: { patientId: true, procedure: { select: { priceCents: true } } },
    }),
    prisma.appointment.groupBy({
      by: ['source'],
      where: { createdAt: { gte: from, lt: to }, isTest: false },
      _count: { _all: true },
    }),
  ]);

  const count = (source: string) => bookings.find((b) => b.source === source)?._count._all ?? 0;

  return {
    leads: leadIds.size,
    responded: respondedIds.size,
    scheduled: new Set(scheduled.map((a) => a.patientId)).size,
    sales: new Set(sales.map((a) => a.patientId)).size,
    revenueCents: sales.reduce((sum, a) => sum + a.procedure.priceCents, 0),
    bookingsByBia: count('bia'),
    bookingsTotal: bookings.reduce((sum, b) => sum + b._count._all, 0),
  };
}

/** Variação percentual em relação ao período anterior (null se não havia base para comparar). */
const change = (current: number, previous: number) =>
  previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10;

const rate = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 1000) / 10);

export async function getDashboard(days: PeriodDays) {
  const [current, previous] = await Promise.all([computePeriod(rangeFor(days)), computePeriod(rangeFor(days, 1))]);

  const responseRate = rate(current.responded, current.leads);
  const previousResponseRate = rate(previous.responded, previous.leads);

  return {
    days,
    stats: {
      leads: { value: current.leads, change: change(current.leads, previous.leads) },
      responseRate: {
        value: responseRate,
        // Para taxas, a variação é em pontos percentuais.
        change: previous.leads === 0 ? null : Math.round((responseRate - previousResponseRate) * 10) / 10,
        responded: current.responded,
      },
      scheduled: {
        value: current.scheduled,
        change: change(current.scheduled, previous.scheduled),
        rate: rate(current.scheduled, current.leads),
      },
      sales: {
        value: current.sales,
        change: change(current.sales, previous.sales),
        rate: rate(current.sales, current.leads),
        revenueCents: current.revenueCents,
      },
    },
    funnel: [
      { label: 'Leads', value: current.leads },
      { label: 'Responderam', value: current.responded },
      { label: 'Agendaram', value: current.scheduled },
      { label: 'Vendas', value: current.sales },
    ],
    bia: { bookings: current.bookingsByBia, totalBookings: current.bookingsTotal },
  };
}
