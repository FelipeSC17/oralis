'use client';

import { useMemo, useState } from 'react';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useWeek } from '@/hooks/useAgenda';
import { useDashboard } from '@/hooks/useDashboard';
import { useRealtimeEvent } from '@/hooks/useRealtime';
import { cn } from '@/lib/cn';
import { RealtimeEvent } from '@/lib/realtime';
import { DASHBOARD_PERIODS } from '@/lib/schemas/dashboard';
import { BiaCard } from './BiaCard';
import { CalendarPanel } from './CalendarPanel';
import { FunnelCard } from './FunnelCard';
import { NextAppointmentCard } from './NextAppointmentCard';
import { RecentConversations } from './RecentConversations';
import { StatsGrid, toStats } from './StatsGrid';
import { WelcomeBanner } from './WelcomeBanner';

/** Visão geral: banner, indicadores e funil à esquerda; agenda e conversas à direita. */
export function DashboardView() {
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const week = useWeek(weekStart);
  // A agenda atual alimenta a "próxima consulta" mesmo quando o calendário navega para outra semana.
  const currentWeek = useWeek(null);
  const [days, setDays] = useState<number>(30);
  const dashboard = useDashboard(days);

  useRealtimeEvent(RealtimeEvent.AgendaUpdated, () => {
    week.reload();
    currentWeek.reload();
  });

  const next = useMemo(() => {
    const now = Date.now();
    return currentWeek.data?.appointments.find((a) => new Date(a.startsAt).getTime() > now) ?? null;
  }, [currentWeek.data]);

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
      {/* Coluna principal */}
      <div className="min-w-0 space-y-5">
        <WelcomeBanner />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Indicadores</h2>
            <p className="text-xs text-ink-3">Últimos {days} dias, comparados com os {days} dias anteriores</p>
          </div>
          {/* Seletor de período (como o "Weekly / Monthly" da referência) */}
          <div role="radiogroup" aria-label="Período dos indicadores" className="flex rounded-full bg-surface p-1 shadow-sm ring-1 ring-line">
            {DASHBOARD_PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                role="radio"
                aria-checked={days === p.days}
                onClick={() => setDays(p.days)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                  days === p.days ? 'bg-night text-white shadow' : 'text-ink-2 hover:text-ink',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {dashboard.error && !dashboard.data && (
          <p role="alert" className="rounded-2xl bg-bad/5 px-4 py-3 text-sm text-bad">
            Não foi possível carregar os indicadores: {dashboard.error}
          </p>
        )}
        <ErrorBoundary name="Indicadores">
          <StatsGrid stats={dashboard.data ? toStats(dashboard.data) : null} />
        </ErrorBoundary>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <ErrorBoundary name="Funil de conversão">
            <FunnelCard steps={dashboard.data?.funnel ?? []} periodLabel={`Últimos ${days} dias`} />
          </ErrorBoundary>
          <div className="grid gap-5">
            <ErrorBoundary name="Próxima consulta">
              <NextAppointmentCard appointment={next} loading={currentWeek.loading && !currentWeek.data} />
            </ErrorBoundary>
            <ErrorBoundary name="Bia">
              <BiaCard bookings={dashboard.data?.bia ?? null} periodLabel={`nos últimos ${days} dias`} />
            </ErrorBoundary>
          </div>
        </div>
      </div>

      {/* Coluna da direita */}
      <aside className="grid min-w-0 content-start gap-8 lg:grid-cols-2 2xl:grid-cols-1" aria-label="Agenda e conversas">
        <ErrorBoundary name="Calendário">
          <CalendarPanel week={week.data} loading={week.loading} onChangeWeek={setWeekStart} />
        </ErrorBoundary>
        <ErrorBoundary name="Conversas recentes">
          <RecentConversations />
        </ErrorBoundary>
      </aside>
    </div>
  );
}
