import { EventEmitter } from 'node:events';
import type { serializeAppointment } from './agenda.service.js';

export type AppointmentChangeAction = 'created' | 'rescheduled' | 'cancelled' | 'confirmed' | 'attended' | 'missed';

export interface AppointmentChange {
  action: AppointmentChangeAction;
  appointment: ReturnType<typeof serializeAppointment>;
  /** Sem mensagem automática para o paciente (a Bia já está falando com ele). */
  silent?: boolean;
}

/**
 * Barramento interno da agenda. O serviço publica aqui toda mudança
 * (venha da recepção ou da Bia) e quem precisar reage: o tempo real
 * atualiza as telas; na Etapa 6, as confirmações automáticas.
 */
interface AgendaEventMap {
  'appointment:changed': [AppointmentChange];
}

export const agendaEvents = new EventEmitter<AgendaEventMap>({ captureRejections: true });
