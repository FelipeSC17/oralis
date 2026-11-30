import { apiGet, apiSend } from '@/lib/api';
import { appointmentSchema, availabilitySchema, clinicSchema, weekSchema } from '@/lib/schemas/agenda';

/** Chamadas da agenda ao backend (todas validadas com Zod). */
export const agendaApi = {
  clinic: (signal?: AbortSignal) => apiGet('/api/clinica', clinicSchema, { signal }),

  week: (weekStart: string | null, signal?: AbortSignal) =>
    apiGet(`/api/agenda${weekStart ? `?semana=${encodeURIComponent(weekStart)}` : ''}`, weekSchema, { signal }),

  availability: (
    params: { date: string; procedureId: string; dentistId?: string; ignoreAppointmentId?: string },
    signal?: AbortSignal,
  ) => {
    const query = new URLSearchParams({ data: params.date, procedimentoId: params.procedureId });
    if (params.dentistId) query.set('dentistaId', params.dentistId);
    if (params.ignoreAppointmentId) query.set('ignorarId', params.ignoreAppointmentId);
    return apiGet(`/api/agenda/disponibilidade?${query}`, availabilitySchema, { signal });
  },

  create: (input: {
    patientName: string;
    patientPhone: string;
    procedureId: string;
    dentistId: string;
    date: string;
    time: string;
    notes?: string;
  }) => apiSend('POST', '/api/agendamentos', { ...input, source: 'recepcao' }, appointmentSchema),

  reschedule: (id: string, input: { date: string; time: string; dentistId?: string }) =>
    apiSend('PATCH', `/api/agendamentos/${encodeURIComponent(id)}`, input, appointmentSchema),

  attendance: (id: string, attended: boolean) =>
    apiSend('POST', `/api/agendamentos/${encodeURIComponent(id)}/comparecimento`, { compareceu: attended }, appointmentSchema),

  confirm: (id: string) => apiSend('POST', `/api/agendamentos/${encodeURIComponent(id)}/confirmar`, {}, appointmentSchema),

  cancel: (id: string, reason?: string) =>
    apiSend('POST', `/api/agendamentos/${encodeURIComponent(id)}/cancelar`, { reason }, appointmentSchema),
};
