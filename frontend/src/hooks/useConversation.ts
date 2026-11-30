'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { chatApi } from '@/lib/chat-api';
import { getSocket, RealtimeEvent } from '@/lib/realtime';
import { chatMessageSchema, conversationStatusSchema, typingSchema, type ChatMessage, type Conversation } from '@/lib/schemas/chat';

/** Junta mensagens sem repetir (a mesma pode chegar pela resposta da API e pelo tempo real). */
function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * Carrega uma conversa e mantém as mensagens atualizadas em tempo real,
 * incluindo o aviso de "digitando..." da Bia.
 */
export function useConversation(conversationId: string) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [typing, setTyping] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await chatApi.get(conversationId, signal);
        setConversation(data);
        setMessages((current) => mergeMessages(current, data.messages));
        setError(null);
      } catch (err) {
        if (signal?.aborted) return;
        setError({
          message: err instanceof Error ? err.message : 'Erro ao carregar a conversa',
          notFound: err instanceof ApiError && err.status === 404,
        });
      }
    },
    [conversationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    setMessages([]);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Tempo real: entra na "sala" da conversa e escuta mensagens novas.
  useEffect(() => {
    const socket = getSocket();
    let reconnecting = false;

    const join = () => {
      socket.emit(RealtimeEvent.JoinConversation, conversationId);
      // Se a conexão caiu, busca o que chegou enquanto estava fora.
      if (reconnecting) load();
      reconnecting = false;
    };
    const onDisconnect = () => {
      reconnecting = true;
      setTyping(false);
    };
    const onMessage = (payload: unknown) => {
      const parsed = chatMessageSchema.safeParse(payload);
      if (parsed.success && parsed.data.conversationId === conversationId) {
        setMessages((current) => mergeMessages(current, [parsed.data]));
      }
    };
    const onTyping = (payload: unknown) => {
      const parsed = typingSchema.safeParse(payload);
      if (parsed.success && parsed.data.conversationId === conversationId) setTyping(parsed.data.typing);
    };
    const onStatus = (payload: unknown) => {
      const parsed = conversationStatusSchema.safeParse(payload);
      if (parsed.success && parsed.data.conversationId === conversationId) {
        setConversation((current) => current && { ...current, status: parsed.data.status });
      }
    };

    if (socket.connected) join();
    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on(RealtimeEvent.ConversationMessage, onMessage);
    socket.on(RealtimeEvent.ConversationTyping, onTyping);
    socket.on(RealtimeEvent.ConversationStatus, onStatus);

    return () => {
      socket.emit(RealtimeEvent.LeaveConversation, conversationId);
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off(RealtimeEvent.ConversationMessage, onMessage);
      socket.off(RealtimeEvent.ConversationTyping, onTyping);
      socket.off(RealtimeEvent.ConversationStatus, onStatus);
    };
  }, [conversationId, load]);

  const send = useCallback(
    async (content: string) => {
      const message = await chatApi.send(conversationId, content);
      setMessages((current) => mergeMessages(current, [message]));
    },
    [conversationId],
  );

  /** Resposta da recepção (central de atendimento). */
  const reply = useCallback(
    async (content: string) => {
      const message = await chatApi.reply(conversationId, content);
      setMessages((current) => mergeMessages(current, [message]));
    },
    [conversationId],
  );

  const changeStatus = useCallback(
    async (change: 'assumir' | 'devolver' | 'encerrar') => {
      const data = await chatApi.changeStatus(conversationId, change);
      setConversation(data);
      setMessages((current) => mergeMessages(current, data.messages));
    },
    [conversationId],
  );

  return { conversation, messages, typing, error, send, reply, changeStatus, reload: load };
}
