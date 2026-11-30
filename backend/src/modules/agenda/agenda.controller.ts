import type { Request, Response } from 'express';
import { logger } from '../../lib/logger.js';
import { audit } from '../auditoria/auditoria.service.js';
import {
  attendanceSchema,
  availabilityQuerySchema,
  cancelSchema,
  createAppointmentSchema,
  idParamSchema,
  rescheduleSchema,
  weekQuerySchema,
} from './agenda.schemas.js';
import * as agenda from './agenda.service.js';

const log = logger.child({ module: 'agenda' });

// Os schemas Zod validam e limpam tudo que chega; erros viram resposta 400 no errorHandler.

export async function getClinic(_req: Request, res: Response) {
  res.json(await agenda.getClinicInfo());
}

export async function getWeek(req: Request, res: Response) {
  const { semana } = weekQuerySchema.parse(req.query);
  res.json(await agenda.getWeek(semana));
}

export async function getAvailability(req: Request, res: Response) {
  const query = availabilityQuerySchema.parse(req.query);
  res.json(
    await agenda.getAvailability({
      date: query.data,
      procedureId: query.procedimentoId,
      dentistId: query.dentistaId,
      ignoreAppointmentId: query.ignorarId,
    }),
  );
}

export async function createAppointment(req: Request, res: Response) {
  const input = createAppointmentSchema.parse(req.body);
  const appointment = await agenda.createAppointment(input);
  log.info({ id: appointment.id, date: appointment.date, start: appointment.start, source: appointment.source }, 'Consulta agendada');
  await audit(req, { action: 'consulta.criada', target: appointment.id, details: { data: appointment.date, horario: appointment.start } });
  res.status(201).json(appointment);
}

export async function rescheduleAppointment(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const appointment = await agenda.rescheduleAppointment(id, rescheduleSchema.parse(req.body));
  log.info({ id, date: appointment.date, start: appointment.start }, 'Consulta remarcada');
  await audit(req, { action: 'consulta.remarcada', target: id, details: { data: appointment.date, horario: appointment.start } });
  res.json(appointment);
}

export async function confirmAppointment(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const appointment = await agenda.confirmAppointment(id);
  log.info({ id }, 'Consulta confirmada');
  await audit(req, { action: 'consulta.confirmada', target: id });
  res.json(appointment);
}

export async function markAttendance(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const { compareceu } = attendanceSchema.parse(req.body);
  const appointment = await agenda.markAttendance(id, compareceu);
  log.info({ id, compareceu }, 'Comparecimento registrado');
  await audit(req, { action: compareceu ? 'consulta.compareceu' : 'consulta.faltou', target: id });
  res.json(appointment);
}

export async function cancelAppointment(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const { reason } = cancelSchema.parse(req.body ?? {});
  const appointment = await agenda.cancelAppointment(id, reason);
  log.info({ id }, 'Consulta cancelada');
  await audit(req, { action: 'consulta.cancelada', target: id });
  res.json(appointment);
}
