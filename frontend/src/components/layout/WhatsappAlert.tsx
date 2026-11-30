'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/components/auth/AuthGate';
import { apiGet } from '@/lib/api';

const statusSchema = z.object({ configured: z.boolean(), state: z.string() });
const CHECK_MS = 2 * 60_000;

/**
 * Faixa no topo quando o WhatsApp da clínica cai: sem ele, a Bia não recebe nem responde
 * e os lembretes não saem. Só aparece depois de duas conferências seguidas sem conexão.
 */
export function WhatsappAlert() {
  const { user } = useAuth();
  const [misses, setMisses] = useState(0);
  const [state, setState] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const check = () =>
      apiGet('/api/whatsapp/situacao', statusSchema)
        .then((s) => {
          if (!alive || !s.configured) return;
          setState(s.state);
          setMisses((m) => (s.state === 'open' ? 0 : m + 1));
        })
        .catch(() => undefined);
    void check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  // "connecting" por alguns segundos é normal (o WhatsApp reconecta sozinho).
  if (misses < 2 || state === 'open') return null;

  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-bad/10 px-4 py-3 ring-1 ring-bad/25">
      <WifiOff className="size-5 shrink-0 text-bad" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-bold text-ink">O WhatsApp da clínica está desconectado.</span>{' '}
        <span className="text-ink-2">A Bia não está recebendo mensagens e os lembretes não saem.</span>
      </p>
      {user.role === 'administrador' ? (
        <Link href="/admin?aba=whatsapp" className="rounded-full bg-bad px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
          Reconectar
        </Link>
      ) : (
        <span className="text-sm font-semibold text-bad">Avise o administrador.</span>
      )}
    </div>
  );
}
