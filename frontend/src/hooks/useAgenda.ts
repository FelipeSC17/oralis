'use client';

import { useCallback, useEffect, useState } from 'react';
import { agendaApi } from '@/lib/agenda-api';
import type { Clinic, Week } from '@/lib/schemas/agenda';

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Erro desconhecido');

/**
 * Carrega a semana da agenda. `weekStart = null` pede a semana atual ao servidor.
 * Os dados da semana anterior ficam na tela enquanto a nova carrega (sem "piscar").
 */
export function useWeek(weekStart: string | null) {
  const [state, setState] = useState<AsyncState<Week>>({ data: null, error: null, loading: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, loading: true }));

    agendaApi
      .week(weekStart, controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((err) => {
        if (!controller.signal.aborted) setState((prev) => ({ ...prev, error: errorMessage(err), loading: false }));
      });

    return () => controller.abort();
  }, [weekStart, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

/** Dados fixos da clínica: procedimentos e dentistas (para os formulários). */
export function useClinic() {
  const [state, setState] = useState<AsyncState<Clinic>>({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    agendaApi
      .clinic(controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((err) => {
        if (!controller.signal.aborted) setState({ data: null, error: errorMessage(err), loading: false });
      });
    return () => controller.abort();
  }, []);

  return state;
}
