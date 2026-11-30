'use client';

import Link from 'next/link';
import { Bell, MessageCircle } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useRecentConversations } from '@/hooks/useRecentConversations';
import { cn } from '@/lib/cn';
import { initials, timeAgo } from '@/lib/dates';

const WHO: Record<string, string> = {
  paciente: 'Paciente',
  bia: 'Bia',
  atendente: 'Recepção',
  sistema: 'Sistema',
  automatica: 'Automática',
};

/** Últimas conversas com a Bia (no lugar das "Notifications" da referência). */
export function RecentConversations() {
  const { data, error } = useRecentConversations();
  const isAdmin = useAuth().user.role === 'administrador';

  return (
    <section aria-labelledby="recent-title">
      <div className="flex items-center justify-between">
        <h2 id="recent-title" className="text-2xl font-bold tracking-tight text-ink">
          Conversas recentes
        </h2>
        <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-night-2 to-night text-white shadow-md" aria-hidden>
          <Bell className="size-4" />
        </span>
      </div>

      <ul className="mt-4 space-y-2">
        {error && !data ? (
          <li role="alert" className="rounded-2xl bg-surface px-4 py-5 text-sm text-bad">
            {error}
          </li>
        ) : !data ? (
          Array.from({ length: 3 }, (_, i) => (
            <li key={i}>
              <Skeleton className="h-20" />
            </li>
          ))
        ) : data.length === 0 ? (
          <li>
            <EmptyState
              icon={MessageCircle}
              title="Nenhuma conversa ainda"
              text="As conversas dos pacientes com a Bia aparecem aqui."
              action={
                isAdmin && (
                  <Link href="/chat" className="text-xs font-semibold text-lav-700 hover:underline">
                    Testar a Bia
                  </Link>
                )
              }
            />
          </li>
        ) : (
          data.slice(0, 5).map((c) => {
            const waiting = c.lastMessage?.role === 'paciente';
            return (
              <li key={c.id} className="flex gap-3 rounded-2xl bg-surface p-3.5 shadow-sm ring-1 ring-line transition hover:ring-lav-200">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-200 to-blush-100 text-sm font-bold text-lav-700 ring-2 ring-white">
                  {initials(c.patient.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-ink">{c.patient.name}</p>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        waiting ? 'bg-night text-white' : 'bg-lav-50 text-lav-700',
                      )}
                    >
                      {waiting ? 'Aguardando' : WHO[c.lastMessage?.role ?? 'bia']}
                    </span>
                  </div>
                  {c.lastMessage && <p className="mt-0.5 line-clamp-2 text-xs text-ink-2">{c.lastMessage.content}</p>}
                  <p className="mt-1 text-[11px] text-ink-3">
                    {c.channel === 'whatsapp' ? 'WhatsApp' : 'Chat simulador'} · {timeAgo(c.lastMessageAt)}
                  </p>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
