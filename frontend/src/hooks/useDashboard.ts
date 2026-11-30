'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { RealtimeEvent } from '@/lib/realtime';
import { dashboardSchema, type Dashboard } from '@/lib/schemas/dashboard';
import { useRealtimeEvent } from './useRealtime';

const REFRESH_MS = 30_000;

/** Indicadores reais do período; recalculados quando a agenda muda e a cada 30 s (novas conversas). */
export function useDashboard(days: number) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await apiGet(`/api/dashboard?dias=${days}`, dashboardSchema));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar os indicadores');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useRealtimeEvent(RealtimeEvent.AgendaUpdated, load, load);

  return { data, error, loading, reload: load };
}
