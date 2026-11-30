import { EventEmitter } from 'node:events';
import type { ConversationStatus } from './conversas.constants.js';
import type { serializeMessage } from './conversas.service.js';

export type SerializedMessage = ReturnType<typeof serializeMessage>;

/**
 * Barramento interno das conversas. O serviço publica aqui e o tempo real
 * entrega para as telas (chat do paciente e, na Etapa 8, a central de atendimento).
 */
interface ConversationEventMap {
  'message:created': [SerializedMessage];
  typing: [{ conversationId: string; typing: boolean }];
  'status:changed': [{ conversationId: string; status: ConversationStatus }];
}

export const conversationEvents = new EventEmitter<ConversationEventMap>({ captureRejections: true });
