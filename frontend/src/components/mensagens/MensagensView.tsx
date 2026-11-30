'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarClock, CalendarPlus, CircleAlert, Send, type LucideIcon } from 'lucide-react';
import { LoadState } from '@/components/admin/shared';
import { EmptyState } from '@/components/ui/EmptyState';
import { button } from '@/lib/ui';
import { useOutbound } from '@/hooks/useOutbound';
import { cn } from '@/lib/cn';
import { OUTBOUND_FILTERS, type OutboundFilter } from '@/lib/schemas/mensagens';
import { OutboundItem } from './OutboundItem';

const FILTER_LABEL: Record<OutboundFilter, string> = {
  todas: 'Todas',
  enviadas: 'Enviadas',
  agendadas: 'Agendadas',
  canceladas: 'Canceladas',
  falhas: 'Com falha',
};

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: number | undefined; icon: LucideIcon; tone: string }) {
  return (
    <div className="glass-card flex items-center gap-4 p-5">
      <span className={cn('grid size-11 place-items-center rounded-2xl', tone)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="tabular text-3xl font-bold tracking-tight text-ink">{value ?? '–'}</p>
        <p className="text-sm text-ink-2">{label}</p>
      </div>
    </div>
  );
}

export function MensagensView() {
  const [filter, setFilter] = useState<OutboundFilter>('todas');
  const { items, summary, error, reload } = useOutbound(filter, 100);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Enviadas hoje" value={summary?.sentToday} icon={Send} tone="bg-good/10 text-good" />
        <SummaryCard label="Agendadas (lembretes)" value={summary?.scheduled} icon={CalendarClock} tone="bg-lav-100 text-lav-600" />
        <SummaryCard label="Com falha" value={summary?.failed} icon={CircleAlert} tone="bg-bad/8 text-bad" />
      </div>

      <section className="glass-card p-5 sm:p-6" aria-label="Lista de mensagens automáticas">
        <div role="tablist" aria-label="Filtrar mensagens" className="flex flex-wrap gap-2">
          {OUTBOUND_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-semibold transition',
                filter === f ? 'bg-night text-white shadow-md' : 'bg-field text-ink-2 hover:bg-lav-50 hover:text-ink',
              )}
            >
              {FILTER_LABEL[f]}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {!items ? (
            <LoadState error={error} onRetry={reload} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Send}
              title={filter === 'todas' ? 'Nenhuma mensagem automática ainda' : `Nenhuma mensagem em "${FILTER_LABEL[filter]}"`}
              text="Ao marcar uma consulta, a Bia envia a confirmação na hora, lembra o paciente 24 h e 12 h antes e, se ele faltar, oferece remarcar. Tudo aparece aqui."
              action={
                filter === 'todas' && (
                  <Link href="/agenda?novo=1" className={button.lavender}>
                    <CalendarPlus className="size-4" aria-hidden />
                    Marcar uma consulta
                  </Link>
                )
              }
            />
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2" aria-live="polite">
              {items.map((m) => (
                <OutboundItem key={m.id} message={m} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
