/** Tamanho do "bloco" da agenda: consultas começam em múltiplos de 30 minutos. */
export const SLOT_MINUTES = 30;

export const APPOINTMENT_STATUSES = ['agendado', 'confirmado', 'concluido', 'cancelado', 'faltou'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Status que ocupam o horário na agenda. */
export const ACTIVE_STATUSES: AppointmentStatus[] = ['agendado', 'confirmado'];

/** Quem marcou a consulta: a IA (Bia) ou a recepção. */
export const APPOINTMENT_SOURCES = ['bia', 'recepcao'] as const;
export type AppointmentSource = (typeof APPOINTMENT_SOURCES)[number];
