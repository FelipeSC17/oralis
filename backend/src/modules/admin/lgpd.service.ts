import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { toClinicDateTime } from '../../lib/time.js';
import { ACTIVE_STATUSES } from '../agenda/agenda.constants.js';
import { cancelAppointment } from '../agenda/agenda.service.js';

/**
 * Pedidos de pacientes com base na LGPD (art. 18): ver os próprios dados (exportar)
 * e pedir a eliminação. Quem atende é o administrador da clínica (a controladora dos dados).
 */

const REMOVED_NAME = 'Paciente removido (LGPD)';

export async function searchPatients(term: string) {
  const digits = term.replace(/\D/g, '');
  const patients = await prisma.patient.findMany({
    where: {
      name: { not: REMOVED_NAME },
      OR: [{ name: { contains: term, mode: 'insensitive' } }, ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : [])],
    },
    include: { _count: { select: { appointments: true, conversations: true } } },
    orderBy: { name: 'asc' },
    take: 20,
  });
  return patients.map((p) => ({
    id: p.id,
    name: p.name,
    phone: p.phone,
    appointments: p._count.appointments,
    conversations: p._count.conversations,
  }));
}

/** Tudo o que o sistema guarda sobre o paciente, num arquivo para entregar a ele. */
export async function exportPatient(id: string) {
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      appointments: { include: { procedure: true, dentist: true }, orderBy: { startsAt: 'asc' } },
      conversations: { include: { messages: { orderBy: { createdAt: 'asc' } } }, orderBy: { createdAt: 'asc' } },
      outbound: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!patient) throw new AppError('Paciente não encontrado', 404);

  const when = (d: Date) => {
    const { date, time } = toClinicDateTime(d);
    return `${date} ${time}`;
  };
  return {
    gerado_em: when(new Date()),
    paciente: { nome: patient.name, whatsapp: patient.phone, cadastrado_em: when(patient.createdAt) },
    consultas: patient.appointments.map((a) => ({
      data: when(a.startsAt),
      procedimento: a.procedure.name,
      dentista: a.dentist.name,
      situacao: a.status,
      observacoes: a.notes,
    })),
    conversas: patient.conversations.map((c) => ({
      canal: c.channel,
      iniciada_em: when(c.createdAt),
      mensagens: c.messages.map((m) => ({ quem: m.role, quando: when(m.createdAt), texto: m.content })),
    })),
    mensagens_automaticas: patient.outbound.map((o) => ({ tipo: o.kind, situacao: o.status, quando: when(o.scheduledFor), texto: o.content })),
  };
}

/**
 * Eliminação a pedido do paciente: apaga conversas e mensagens, desmarca as consultas futuras
 * e tira nome e telefone das consultas antigas (que ficam só como número para a agenda da clínica).
 */
export async function erasePatient(id: string) {
  const patient = await prisma.patient.findUnique({ where: { id } });
  if (!patient) throw new AppError('Paciente não encontrado', 404);

  const upcoming = await prisma.appointment.findMany({
    where: { patientId: id, status: { in: ACTIVE_STATUSES }, startsAt: { gt: new Date() } },
    select: { id: true },
  });
  for (const a of upcoming) await cancelAppointment(a.id, 'Dados apagados a pedido do paciente (LGPD)', { silent: true });

  const [conversations, outbound] = await prisma.$transaction([
    prisma.conversation.deleteMany({ where: { patientId: id } }),
    prisma.outboundMessage.deleteMany({ where: { patientId: id } }),
    prisma.appointment.updateMany({ where: { patientId: id }, data: { notes: null, cancelReason: null } }),
    prisma.patient.update({ where: { id }, data: { name: REMOVED_NAME, phone: `removido-${id}` } }),
  ]);
  return { conversations: conversations.count, outbound: outbound.count, cancelled: upcoming.length };
}
