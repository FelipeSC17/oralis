'use client';

import { useEffect, useRef, useState } from 'react';
import { useRealtimeEvent } from '@/hooks/useRealtime';
import { chatApi } from '@/lib/chat-api';
import { RealtimeEvent } from '@/lib/realtime';
import type { ConversationListItem } from '@/lib/schemas/chat';

const REFRESH_MS = 15_000;

/** Conversas mais recentes, atualizadas em tempo real (e a cada 15 segundos, por segurança). */
export function useRecentConversations(channel?: ConversationListItem['channel']) {
  const [data, setData] = useState<ConversationListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef<() => void>(() => {});

  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      chatApi
        .list(controller.signal, channel)
        .then((list) => {
          setData(list);
          setError(null);
        })
        .catch((err) => !controller.signal.aborted && setError(err instanceof Error ? err.message : 'Erro'));

    loadRef.current = load;
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [channel]);

  useRealtimeEvent(
    RealtimeEvent.ConversationsUpdated,
    () => loadRef.current(),
    () => loadRef.current(),
  );

  return { data, error };
}
