'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { healthSchema, type Health } from '@/lib/schemas/health';

export type BackendStatus =
  | { state: 'loading' }
  | { state: 'online'; health: Health }
  | { state: 'offline'; error: string };

const POLL_INTERVAL_MS = 15_000;

/** Consulta /health periodicamente para mostrar se o servidor está no ar. */
export function useBackendStatus(): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>({ state: 'loading' });

  useEffect(() => {
    let active = true;

    async function check() {
      try {
        const health = await apiGet('/health', healthSchema);
        if (active) setStatus({ state: 'online', health });
      } catch (err) {
        if (active) setStatus({ state: 'offline', error: err instanceof Error ? err.message : 'Erro desconhecido' });
      }
    }

    check();
    const timer = setInterval(check, POLL_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return status;
}
