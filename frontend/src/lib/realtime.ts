import { io, type Socket } from 'socket.io-client';
import { API_URL } from '@/lib/api';

/** Nomes dos eventos enviados pelo backend (iguais aos de backend/src/lib/realtime.ts). */
export const RealtimeEvent = {
  AgendaUpdated: 'agenda:atualizada',
  ConversationMessage: 'conversa:mensagem',
  ConversationTyping: 'conversa:digitando',
  ConversationStatus: 'conversa:status',
  ConversationsUpdated: 'conversas:atualizada',
  OutboundUpdated: 'mensagens:atualizada',
  JoinConversation: 'conversa:entrar',
  LeaveConversation: 'conversa:sair',
} as const;

let socket: Socket | null = null;

/** Uma única conexão de tempo real compartilhada por todo o painel. */
export function getSocket(): Socket {
  socket ??= io(API_URL, {
    transports: ['websocket', 'polling'],
    // Leva o cookie de login: o servidor só entrega tempo real para a equipe logada.
    withCredentials: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
  });
  return socket;
}
