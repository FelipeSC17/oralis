'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket } from '@/lib/realtime';

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

/** Estado da conexão de tempo real (para o indicador da barra lateral). */
export function useRealtimeStatus(): RealtimeStatus {
  const [status, setStatus] = useState<RealtimeStatus>('connecting');

  useEffect(() => {
    const socket = getSocket();
    const update = () => setStatus(socket.connected ? 'connected' : 'disconnected');
    update();
    socket.on('connect', update);
    socket.on('disconnect', update);
    socket.on('connect_error', update);
    return () => {
      socket.off('connect', update);
      socket.off('disconnect', update);
      socket.off('connect_error', update);
    };
  }, []);

  return status;
}

/**
 * Executa `handler` sempre que o servidor enviar `event`.
 * `onReconnect` roda quando a conexão volta, para buscar o que se perdeu enquanto caiu.
 */
export function useRealtimeEvent(event: string, handler: (payload: unknown) => void, onReconnect?: () => void) {
  // Guarda as funções mais recentes sem precisar reinscrever o evento a cada render.
  const handlerRef = useRef(handler);
  const reconnectRef = useRef(onReconnect);
  handlerRef.current = handler;
  reconnectRef.current = onReconnect;

  useEffect(() => {
    const socket = getSocket();
    let wasDisconnected = false;

    const onEvent = (payload: unknown) => handlerRef.current(payload);
    const onDisconnect = () => {
      wasDisconnected = true;
    };
    const onConnect = () => {
      if (wasDisconnected) reconnectRef.current?.();
      wasDisconnected = false;
    };

    socket.on(event, onEvent);
    socket.on('disconnect', onDisconnect);
    socket.on('connect', onConnect);
    return () => {
      socket.off(event, onEvent);
      socket.off('disconnect', onDisconnect);
      socket.off('connect', onConnect);
    };
  }, [event]);
}
