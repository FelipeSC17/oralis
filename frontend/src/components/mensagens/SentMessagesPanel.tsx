'use client';

import Link from 'next/link';
import { Send } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useOutbound } from '@/hooks/useOutbound';
import { OutboundItem } from './OutboundItem';

/** Painel lateral compacto: últimas confirmações e lembretes disparados (atualiza em tempo real). */
export function SentMessagesPanel({ limit = 6 }: { limit?: number }) {
  const { items, summary, error } = useOutbound('todas', limit);

  return (
    <section aria-labelledby="sent-panel-title">
      <div className="flex items-center justify-between">
        <h2 id="sent-panel-title" className="text-xl font-bold tracking-tight text-ink">
          Mensagens enviadas
        </h2>
        <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-night-2 to-night text-white shadow-md" aria-hidden>
          <Send className="size-4" />
        </span>
      </div>
      {summary && (
        <p className="mt-1 text-xs text-ink-3">
          <span className="tabular font-semibold text-ink-2">{summary.sentToday}</span> enviadas hoje ·{' '}
          <span className="tabular font-semibold text-ink-2">{summary.scheduled}</span> agendadas
          {summary.failed > 0 && (
            <>
              {' '}· <span className="font-semibold text-bad">{summary.failed} com falha</span>
            </>
          )}
        </p>
      )}

      <ul className="mt-3 space-y-2" aria-live="polite">
        {error && !items ? (
          <li role="alert" className="rounded-2xl bg-surface p-4 text-sm text-bad">
            {error}
          </li>
        ) : !items ? (
          Array.from({ length: 3 }, (_, i) => (
            <li key={i}>
              <Skeleton className="h-20" />
            </li>
          ))
        ) : items.length === 0 ? (
          <li>
            <EmptyState icon={Send} title="Nenhuma mensagem ainda" text="Marque uma consulta para ver a confirmação aparecer aqui." />
          </li>
        ) : (
          items.map((m) => <OutboundItem key={m.id} message={m} compact />)
        )}
      </ul>
      <Link href="/mensagens" className="mt-3 inline-block text-sm font-semibold text-lav-700 hover:underline">
        Ver todas
      </Link>
    </section>
  );
}
