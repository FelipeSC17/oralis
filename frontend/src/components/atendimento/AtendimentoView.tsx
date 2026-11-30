'use client';

import { useState } from 'react';
import { MessagesSquare } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useRecentConversations } from '@/hooks/useRecentConversations';
import { cn } from '@/lib/cn';
import { initials, timeAgo } from '@/lib/dates';
import type { ConversationListItem } from '@/lib/schemas/chat';
import { ConversationPanel, STATUS_LABEL } from './ConversationPanel';

const FILTERS = [
  { id: 'todas', label: 'Todas' },
  { id: 'bia', label: 'Com a Bia' },
  { id: 'humano', label: 'Com a recepção' },
  { id: 'encerrada', label: 'Encerradas' },
] as const;

type Filter = (typeof FILTERS)[number]['id'];

function ConversationRow({ item, active, onOpen }: { item: ConversationListItem; active: boolean; onOpen: () => void }) {
  const waiting = item.status === 'humano' && item.lastMessage?.role === 'paciente';
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex w-full gap-3 rounded-2xl p-3 text-left ring-1 transition',
          active ? 'bg-lav-100 ring-lav-300' : 'bg-surface ring-line hover:ring-lav-200',
        )}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-200 to-blush-100 text-sm font-bold text-lav-700 ring-2 ring-white">
          {initials(item.patient.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-bold text-ink">{item.patient.name}</span>
            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                waiting ? 'bg-night text-white' : item.status === 'humano' ? 'bg-blush-100 text-[#9a5a37]' : item.status === 'bia' ? 'bg-lav-50 text-lav-700' : 'bg-field text-ink-3',
              )}
            >
              {waiting ? 'Aguardando' : STATUS_LABEL[item.status]}
            </span>
          </span>
          {item.lastMessage && <span className="mt-0.5 line-clamp-1 text-xs text-ink-2">{item.lastMessage.content}</span>}
          <span className="mt-1 block text-[11px] text-ink-3">
            {item.channel === 'whatsapp' ? 'WhatsApp' : 'Chat simulador'} · {timeAgo(item.lastMessageAt)}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Lista de conversas à esquerda e a conversa aberta à direita (no celular, uma de cada vez). */
export function AtendimentoView({ channel, emptyMessage }: { channel: ConversationListItem['channel']; emptyMessage: string }) {
  const { data, error } = useRecentConversations(channel);
  const [filter, setFilter] = useState<Filter>('todas');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = data?.filter((c) => filter === 'todas' || c.status === filter) ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <section aria-label="Conversas" className={cn('glass-card flex h-[calc(100dvh-12rem)] min-h-[460px] flex-col overflow-hidden', selectedId && 'hidden lg:flex')}>
        <div className="flex flex-wrap gap-1 border-b border-line p-3" role="group" aria-label="Filtrar conversas">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                filter === f.id ? 'bg-night text-white' : 'text-ink-2 hover:bg-field hover:text-ink',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <ul className="flex-1 space-y-2 overflow-y-auto p-3">
          {error && !data ? (
            <li role="alert" className="rounded-2xl bg-surface px-4 py-5 text-sm text-bad">
              {error}
            </li>
          ) : !data ? (
            Array.from({ length: 4 }, (_, i) => (
              <li key={i}>
                <Skeleton className="h-20" />
              </li>
            ))
          ) : visible.length === 0 ? (
            <li>
              <EmptyState
                icon={MessagesSquare}
                title={data.length === 0 ? 'Nenhuma conversa ainda' : 'Nada neste filtro'}
                text={data.length === 0 ? emptyMessage : 'Escolha "Todas" para ver as outras conversas.'}
              />
            </li>
          ) : (
            visible.map((c) => <ConversationRow key={c.id} item={c} active={c.id === selectedId} onOpen={() => setSelectedId(c.id)} />)
          )}
        </ul>
      </section>

      {selectedId ? (
        <ConversationPanel key={selectedId} conversationId={selectedId} onBack={() => setSelectedId(null)} />
      ) : (
        <div className="glass-card hidden h-[calc(100dvh-12rem)] min-h-[460px] flex-col items-center justify-center gap-3 p-8 text-center lg:flex">
          <span className="grid size-14 place-items-center rounded-full bg-lav-100 text-lav-700">
            <MessagesSquare className="size-6" aria-hidden />
          </span>
          <p className="font-bold text-ink">Escolha uma conversa</p>
          <p className="max-w-xs text-sm text-ink-2">Acompanhe o que a Bia está respondendo e assuma quando o paciente precisar da recepção.</p>
        </div>
      )}
    </div>
  );
}
