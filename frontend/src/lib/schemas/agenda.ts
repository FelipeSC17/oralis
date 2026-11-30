import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^\d{2}:\d{2}$/);

export const appointmentStatusSchema = z.enum(['agendado', 'confirmado', 'concluido', 'cancelado', 'faltou']);
export const appointmentSourceSchema = z.enum(['bia', 'recepcao']);

export const appointmentSchema = z.object({
  id: z.string(),
  status: appointmentStatusSchema,
  source: appointmentSourceSchema,
  /** Marcada no "Testar a Bia": some no fim do dia. */
  isTest: z.boolean(),
  notes: z.string().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  date,
  start: time,
  end: time,
  patient: z.object({ id: z.string(), name: z.string(), phone: z.string() }),
  dentist: z.object({ id: z.string(), name: z.string(), color: z.string() }),
  procedure: z.object({ id: z.string(), name: z.string(), durationMinutes: z.number().int().positive() }),
});

export const businessHoursSchema = z.object({
  opensAt: time,
  closesAt: time,
  breakStart: time.nullable(),
  breakEnd: time.nullable(),
});

export const weekSchema = z.object({
  weekStart: date,
  today: date,
  days: z.array(z.object({ date, weekday: z.number().int(), hours: businessHoursSchema.nullable() })).length(7),
  appointments: z.array(appointmentSchema),
});

export const clinicSchema = z.object({
  name: z.string(),
  timezone: z.string(),
  today: date,
  procedures: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      description: z.string(),
      durationMinutes: z.number().int().positive(),
      priceCents: z.number().int().nonnegative(),
      priceFrom: z.boolean(),
    }),
  ),
  dentists: z.array(z.object({ id: z.string(), name: z.string(), specialty: z.string(), color: z.string() })),
});

export const availabilitySchema = z.object({
  date,
  closed: z.boolean(),
  slots: z.array(z.object({ time, dentistIds: z.array(z.string()) })),
});

/** Aviso de tempo real enviado pelo backend quando a agenda muda. */
export const appointmentChangeSchema = z.object({
  action: z.enum(['created', 'rescheduled', 'cancelled', 'confirmed', 'attended', 'missed']),
  appointment: appointmentSchema,
});

export type Appointment = z.infer<typeof appointmentSchema>;
export type AppointmentChange = z.infer<typeof appointmentChangeSchema>;
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>;
export type BusinessHours = z.infer<typeof businessHoursSchema>;
export type Week = z.infer<typeof weekSchema>;
export type Clinic = z.infer<typeof clinicSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
