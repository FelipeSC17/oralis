'use client';

import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { apiGet } from '@/lib/api';
import { RealtimeEvent } from '@/lib/realtime';
import {
  outboundSchema,
  outboundSummarySchema,
  type Outbound,
  type OutboundFilter,
  type OutboundSummary,
} from '@/lib/schemas/mensagens';
import { useRealtimeEvent } from './useRealtime';

const MATCHES: Record<OutboundFilter, (o: Outbound) => boolean> = {
  todas: () => true,
  enviadas: (o) => o.status === 'enviada',
  agendadas: (o) => o.status === 'agendada' || o.status === 'enviando',
  canceladas: (o) => o.status === 'cancelada',
  falhas: (o) => o.status === 'falhou',
};

/**
 * Mensagens automáticas (confirmações e lembretes), atualizadas em tempo real:
 * quando uma é agendada, enviada ou cancelada, a lista muda sozinha.
 */
export function useOutbound(filter: OutboundFilter, limit = 50) {
  const [items, setItems] = useState<Outbound[] | null>(null);
  const [summary, setSummary] = useState<OutboundSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, resume] = await Promise.all([
        apiGet(`/api/mensagens?filtro=${filter}&limite=${limit}`, z.array(outboundSchema)),
        apiGet('/api/mensagens/resumo', outboundSummarySchema),
      ]);
      setItems(list);
      setSummary(resume);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar as mensagens');
    }
  }, [filter, limit]);

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  useRealtimeEvent(
    RealtimeEvent.OutboundUpdated,
    (payload) => {
      const parsed = outboundSchema.safeParse(payload);
      if (!parsed.success) return;
      const message = parsed.data;
      setItems((current) => {
        if (!current) return current;
        const without = current.filter((m) => m.id !== message.id);
        // Entra no topo se combina com o filtro; sai da lista se deixou de combinar (ex.: agendada → enviada).
        return MATCHES[filter](message) ? [message, ...without].slice(0, limit) : without;
      });
      // O resumo (contadores) é recalculado no servidor.
      apiGet('/api/mensagens/resumo', outboundSummarySchema).then(setSummary).catch(() => undefined);
    },
    load,
  );

  return { items, summary, error, reload: load };
}
