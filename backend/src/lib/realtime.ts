import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env.js';
import { agendaEvents } from '../modules/agenda/agenda.events.js';
import { readCookie, SESSION_COOKIE } from '../modules/auth/auth.middleware.js';
import { getSessionUser } from '../modules/auth/auth.service.js';
import { conversationEvents } from '../modules/conversas/conversas.events.js';
import { outboundEvents } from '../modules/mensagens/mensagens.service.js';
import { logger } from './logger.js';

const log = logger.child({ module: 'realtime' });

/** Nomes dos eventos trocados com as telas (o frontend usa os mesmos nomes). */
export const RealtimeEvent = {
  AgendaUpdated: 'agenda:atualizada',
  ConversationMessage: 'conversa:mensagem',
  ConversationTyping: 'conversa:digitando',
  ConversationStatus: 'conversa:status',
  /** Aviso sem conteúdo para as listas de conversas buscarem a versão nova. */
  ConversationsUpdated: 'conversas:atualizada',
  OutboundUpdated: 'mensagens:atualizada',
  /** Tela → servidor: passar a receber as mensagens de uma conversa. */
  JoinConversation: 'conversa:entrar',
  LeaveConversation: 'conversa:sair',
} as const;

const conversationRoom = (id: string) => `conversa:${id}`;
const conversationIdSchema = z.string().min(1).max(40);

/**
 * Canal de tempo real (WebSocket via Socket.IO).
 * As telas só escutam; a única coisa que podem pedir é entrar/sair da "sala" de uma conversa,
 * para receber apenas as mensagens dela.
 */
export function initRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()), credentials: true },
    maxHttpBufferSize: 10_000,
  });

  // As mensagens têm dados de pacientes: só quem está logado recebe.
  io.use(async (socket, next) => {
    const user = await getSessionUser(readCookie(socket.request, SESSION_COOKIE)).catch(() => null);
    next(user ? undefined : new Error('Faça login para continuar'));
  });

  io.on('connection', (socket) => {
    log.info({ clients: io.engine.clientsCount }, 'Tela conectada ao tempo real');

    socket.on(RealtimeEvent.JoinConversation, (id: unknown) => {
      const parsed = conversationIdSchema.safeParse(id);
      if (parsed.success) socket.join(conversationRoom(parsed.data));
    });
    socket.on(RealtimeEvent.LeaveConversation, (id: unknown) => {
      const parsed = conversationIdSchema.safeParse(id);
      if (parsed.success) socket.leave(conversationRoom(parsed.data));
    });

    socket.on('disconnect', () => log.info({ clients: io.engine.clientsCount }, 'Tela desconectada'));
  });

  agendaEvents.on('appointment:changed', (change) => {
    io.emit(RealtimeEvent.AgendaUpdated, change);
    log.info({ action: change.action, id: change.appointment.id }, 'Agenda atualizada enviada às telas');
  });

  conversationEvents.on('message:created', (message) => {
    io.to(conversationRoom(message.conversationId)).emit(RealtimeEvent.ConversationMessage, message);
    io.emit(RealtimeEvent.ConversationsUpdated, { conversationId: message.conversationId });
  });
  conversationEvents.on('status:changed', (payload) => {
    io.to(conversationRoom(payload.conversationId)).emit(RealtimeEvent.ConversationStatus, payload);
    io.emit(RealtimeEvent.ConversationsUpdated, { conversationId: payload.conversationId });
  });
  outboundEvents.on('outbound:changed', (message) => {
    io.emit(RealtimeEvent.OutboundUpdated, message);
  });

  conversationEvents.on('typing', (payload) => {
    io.to(conversationRoom(payload.conversationId)).emit(RealtimeEvent.ConversationTyping, payload);
  });

  return io;
}
