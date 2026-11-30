import { apiGet, apiSend } from '@/lib/api';
import { chatMessageSchema, conversationListSchema, conversationSchema } from '@/lib/schemas/chat';

/** Chamadas do chat ao backend (todas validadas com Zod). */
export const chatApi = {
  list: (signal?: AbortSignal, channel?: 'simulador' | 'whatsapp') =>
    apiGet(`/api/conversas${channel ? `?canal=${channel}` : ''}`, conversationListSchema, { signal }),

  start: (input: { name: string; phone: string }) => apiSend('POST', '/api/conversas', input, conversationSchema),

  get: (id: string, signal?: AbortSignal) =>
    apiGet(`/api/conversas/${encodeURIComponent(id)}`, conversationSchema, { signal }),

  send: (id: string, content: string) =>
    apiSend('POST', `/api/conversas/${encodeURIComponent(id)}/mensagens`, { content }, chatMessageSchema),

  /** Resposta da recepção (exige a conversa assumida). */
  reply: (id: string, content: string) =>
    apiSend('POST', `/api/conversas/${encodeURIComponent(id)}/respostas`, { content }, chatMessageSchema),

  changeStatus: (id: string, change: 'assumir' | 'devolver' | 'encerrar') =>
    apiSend('POST', `/api/conversas/${encodeURIComponent(id)}/${change}`, {}, conversationSchema),
};
