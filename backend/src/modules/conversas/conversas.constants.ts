/** Quem escreveu a mensagem. "automatica" = confirmação/lembrete enviado pela clínica. */
export const MESSAGE_ROLES = ['paciente', 'bia', 'atendente', 'sistema', 'automatica'] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

/** Por onde a conversa chegou. */
export const CONVERSATION_CHANNELS = ['simulador', 'whatsapp'] as const;
export type ConversationChannel = (typeof CONVERSATION_CHANNELS)[number];

/** Quem está respondendo: a Bia, a recepção (Etapa 8) ou ninguém (encerrada). */
export const CONVERSATION_STATUSES = ['bia', 'humano', 'encerrada'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const MAX_MESSAGE_LENGTH = 1000;
/** Quantas mensagens anteriores a Bia "lembra" ao responder (menos texto = resposta mais rápida e barata). */
export const HISTORY_LIMIT = 16;
