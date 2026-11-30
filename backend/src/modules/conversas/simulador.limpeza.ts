import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { fromClinicDateTime, todayInClinic } from '../../lib/time.js';

const log = logger.child({ module: 'simulador' });

/** De quanto em quanto tempo confere se há testes de dias anteriores para apagar. */
const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Apaga o que foi criado no "Testar a Bia": consultas de teste, conversas do simulador e
 * pacientes que só existiam por causa delas. `before` = só o que foi criado antes dessa data.
 * Pacientes de verdade (com consulta real, conversa do WhatsApp ou mensagem automática) nunca são apagados.
 */
export async function clearSimulatorData(before?: Date) {
  const created = before ? { lt: before } : undefined;
  const tests = await prisma.appointment.findMany({ where: { isTest: true, createdAt: created }, select: { id: true, patientId: true } });
  const conversations = await prisma.conversation.findMany({ where: { channel: 'simulador', createdAt: created }, select: { id: true, patientId: true } });
  if (tests.length === 0 && conversations.length === 0) return { appointments: 0, conversations: 0, patients: 0 };

  const touched = [...new Set([...tests, ...conversations].map((x) => x.patientId))];
  await prisma.outboundMessage.deleteMany({ where: { appointmentId: { in: tests.map((t) => t.id) } } });
  await prisma.appointment.deleteMany({ where: { id: { in: tests.map((t) => t.id) } } });
  await prisma.conversation.deleteMany({ where: { id: { in: conversations.map((c) => c.id) } } });
  const { count: patients } = await prisma.patient.deleteMany({
    where: { id: { in: touched }, appointments: { none: {} }, conversations: { none: {} }, outbound: { none: {} } },
  });

  log.info({ appointments: tests.length, conversations: conversations.length, patients }, 'Testes do simulador apagados');
  return { appointments: tests.length, conversations: conversations.length, patients };
}

/** Todo dia: os testes de ontem para trás somem sozinhos (os de hoje continuam para consulta). */
export function startSimulatorCleanup() {
  const run = () =>
    clearSimulatorData(fromClinicDateTime(todayInClinic(), '00:00')).catch((err) => log.error({ err }, 'Falha ao apagar testes do simulador'));
  void run();
  setInterval(run, CHECK_INTERVAL_MS).unref();
}
