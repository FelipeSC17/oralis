import { z } from 'zod';
import { normalizePhone, sanitizeText } from '../../lib/text.js';
import { isValidDate } from '../../lib/time.js';
import { APPOINTMENT_SOURCES } from './agenda.constants.js';

const dateSchema = z
  .string({ error: 'Informe a data' })
  .refine(isValidDate, 'Data inválida (use o formato AAAA-MM-DD)');

const timeSchema = z
  .string({ error: 'Informe o horário' })
  .regex(/^([01]\d|2[0-3]):(00|30)$/, 'Horário inválido (use HH:00 ou HH:30)');

const idSchema = z.string().min(1).max(40);

const optionalText = (max: number) =>
  z
    .string()
    .max(max, `Máximo de ${max} caracteres`)
    .optional()
    .transform((value) => sanitizeText(value, max) ?? undefined);

export const weekQuerySchema = z.object({ semana: dateSchema.optional() });

export const availabilityQuerySchema = z.object({
  data: dateSchema,
  procedimentoId: idSchema,
  dentistaId: idSchema.optional(),
  /** Na remarcação, a própria consulta não deve bloquear os horários. */
  ignorarId: idSchema.optional(),
});

export const createAppointmentSchema = z.object({
  patientName: z
    .string({ error: 'Informe o nome do paciente' })
    .transform((value) => sanitizeText(value, 100) ?? '')
    .refine((value) => value.length >= 2, 'Informe o nome do paciente'),
  patientPhone: z
    .string({ error: 'Informe o telefone' })
    .transform((value, ctx) => {
      const phone = normalizePhone(value);
      if (!phone) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Telefone inválido (use DDD + número)' });
        return z.NEVER;
      }
      return phone;
    }),
  procedureId: idSchema,
  dentistId: idSchema,
  date: dateSchema,
  time: timeSchema,
  notes: optionalText(500),
  source: z.enum(APPOINTMENT_SOURCES).default('recepcao'),
});

export const rescheduleSchema = z.object({
  date: dateSchema,
  time: timeSchema,
  dentistId: idSchema.optional(),
});

export const cancelSchema = z.object({ reason: optionalText(300) });

export const attendanceSchema = z.object({
  compareceu: z.boolean({ error: 'Informe se o paciente compareceu' }),
});

export const idParamSchema = z.object({ id: idSchema });

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type RescheduleInput = z.infer<typeof rescheduleSchema>;
