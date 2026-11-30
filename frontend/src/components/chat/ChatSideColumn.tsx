'use client';

import { useState } from 'react';
import { CalendarPanel } from '@/components/dashboard/CalendarPanel';
import { SentMessagesPanel } from '@/components/mensagens/SentMessagesPanel';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useWeek } from '@/hooks/useAgenda';
import { useRealtimeEvent } from '@/hooks/useRealtime';
import { RealtimeEvent } from '@/lib/realtime';

/**
 * Coluna ao lado do chat: agenda da semana e mensagens enviadas, as duas em tempo real.
 * Assim dá para conversar com a Bia e ver, na mesma tela, a consulta surgir na agenda
 * e a confirmação ser disparada.
 */
export function ChatSideColumn() {
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const week = useWeek(weekStart);
  useRealtimeEvent(RealtimeEvent.AgendaUpdated, week.reload, week.reload);

  return (
    <aside className="min-w-0 space-y-8" aria-label="Agenda e mensagens enviadas">
      <ErrorBoundary name="Agenda">
        <CalendarPanel week={week.data} loading={week.loading} onChangeWeek={setWeekStart} />
      </ErrorBoundary>
      <ErrorBoundary name="Mensagens enviadas">
        <SentMessagesPanel limit={5} />
      </ErrorBoundary>
    </aside>
  );
}
