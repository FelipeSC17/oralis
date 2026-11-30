'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { useBackendStatus } from '@/hooks/useBackendStatus';
import { AI_NAMES } from '@/lib/schemas/health';
import { button } from '@/lib/ui';

/** Espiral de anéis lilás (enfeite como o da referência "Unleash Your Potential"). */
function Coil() {
  return (
    <svg viewBox="0 0 120 200" className="h-full w-auto" aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse
          key={i}
          cx="60"
          cy={30 + i * 24}
          rx="44"
          ry="16"
          fill="none"
          stroke={i === 3 ? '#efc9b2' : i % 2 ? '#cbbdf1' : '#e2d9f7'}
          strokeWidth="14"
        />
      ))}
    </svg>
  );
}

/** Cartão da Bia: quantas consultas ela marcou no período, se a IA está ligada, e atalho para o chat. */
export function BiaCard({
  bookings,
  periodLabel,
}: {
  bookings: { bookings: number; totalBookings: number } | null;
  periodLabel: string;
}) {
  const status = useBackendStatus();
  const isAdmin = useAuth().user.role === 'administrador';
  const provider = status.state === 'online' ? status.health.bia : null;
  const share = bookings && bookings.totalBookings > 0 ? Math.round((bookings.bookings / bookings.totalBookings) * 100) : 0;

  return (
    <section className="glass-card flex items-center gap-4 overflow-hidden p-5" aria-labelledby="bia-card-title">
      <div className="h-32 shrink-0 rounded-2xl bg-gradient-to-b from-lav-50 to-blush-50 px-2 ring-1 ring-lav-100">
        <Coil />
      </div>
      <div className="min-w-0">
        <h2 id="bia-card-title" className="text-lg font-bold leading-tight text-ink">
          A Bia atende 24 horas
        </h2>
        {bookings && (
          <p className="mt-1.5 text-sm text-ink-2">
            <span className="tabular text-2xl font-bold text-ink">{bookings.bookings}</span>{' '}
            {bookings.bookings === 1 ? 'consulta marcada' : 'consultas marcadas'} por ela {periodLabel}
            {bookings.totalBookings > 0 && <span className="text-ink-3"> ({share}% da agenda)</span>}
          </p>
        )}
        <p className="mt-1 text-xs text-ink-3">
          {!provider
            ? 'Verificando a inteligência artificial...'
            : provider === 'provisoria'
              ? 'IA desligada: cadastre a chave em Administração.'
              : `IA ativa com o ${AI_NAMES[provider]}.`}
        </p>
        {isAdmin && (
          <Link href="/chat" className={`${button.lavender} mt-3 px-4 py-2`}>
            <Sparkles className="size-4" aria-hidden />
            Testar a Bia
          </Link>
        )}
      </div>
    </section>
  );
}
