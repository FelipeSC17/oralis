'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { addDays, formatDayMonth, formatMonthYear, formatWeekday } from '@/lib/dates';
import { button } from '@/lib/ui';
import type { Week } from '@/lib/schemas/agenda';
import { dentistDot } from '@/components/agenda/appearance';

interface Props {
  week: Week | null;
  loading: boolean;
  onChangeWeek: (weekStart: string) => void;
}

/** Faixa de dias da semana + consultas do dia escolhido (coluna direita da referência). */
export function CalendarPanel({ week, loading, onChangeWeek }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  // Ao trocar de semana, seleciona hoje (se estiver nela) ou o primeiro dia.
  useEffect(() => {
    if (!week) return;
    setSelected((current) => {
      if (current && week.days.some((d) => d.date === current)) return current;
      return week.days.some((d) => d.date === week.today) ? week.today : (week.days[0]?.date ?? null);
    });
  }, [week]);

  const days = week?.days.filter((d) => d.hours) ?? [];
  const dayAppointments = week?.appointments.filter((a) => a.date === selected) ?? [];

  return (
    <section aria-labelledby="calendar-title">
      <div className="flex items-center justify-between">
        <h2 id="calendar-title" className="text-2xl font-bold tracking-tight text-ink">
          {week ? formatMonthYear(week.weekStart) : 'Agenda'}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => week && onChangeWeek(addDays(week.weekStart, -7))}
            disabled={!week}
            aria-label="Semana anterior"
            className={button.icon}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => week && onChangeWeek(addDays(week.weekStart, 7))}
            disabled={!week}
            aria-label="Próxima semana"
            className={button.icon}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* Faixa de dias */}
      <div className="mt-4 grid grid-cols-6 gap-1" role="group" aria-label="Dias da semana">
        {loading && !week
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)
          : days.map((day) => {
              const active = day.date === selected;
              const count = week!.appointments.filter((a) => a.date === day.date).length;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelected(day.date)}
                  aria-pressed={active}
                  aria-label={`${formatWeekday(day.date)} ${formatDayMonth(day.date)}, ${count} consulta(s)`}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-2xl py-2.5 transition',
                    active ? 'bg-gradient-to-b from-night-2 to-night text-white shadow-[0_12px_24px_-12px_rgb(30_26_43/0.8)]' : 'text-ink hover:bg-surface hover:shadow-sm',
                  )}
                >
                  <span className={cn('text-xs capitalize', active ? 'text-white/70' : 'text-ink-3')}>
                    {formatWeekday(day.date)}
                  </span>
                  <span className="text-lg font-bold">{day.date.slice(8)}</span>
                  <span
                    className={cn('size-1.5 rounded-full', count ? (active ? 'bg-lav-300' : 'bg-lav-500') : 'bg-transparent')}
                    aria-hidden
                  />
                </button>
              );
            })}
      </div>

      {/* Consultas do dia */}
      <div className="mt-5 flex items-center justify-between">
        <h3 className="text-lg font-bold text-ink">Consultas do dia</h3>
        <Link href="/agenda" className="text-sm font-semibold text-lav-700 hover:underline">
          Ver agenda
        </Link>
      </div>
      <ul className="mt-3 space-y-2" aria-live="polite">
        {loading && !week ? (
          <li>
            <Skeleton className="h-16" />
          </li>
        ) : dayAppointments.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-lav-200 bg-surface/60 px-4 py-5 text-center text-sm text-ink-3">Nenhuma consulta neste dia.</li>
        ) : (
          dayAppointments.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-line transition hover:ring-lav-200">
              <span className="tabular w-14 shrink-0 rounded-xl bg-lav-50 py-2 text-center text-xs font-bold text-lav-700 ring-1 ring-lav-100">{a.start}</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 truncate text-sm font-bold text-ink">
                  {a.source === 'bia' && <Sparkles className="size-3.5 shrink-0 text-lav-500" aria-label="Marcada pela Bia" />}
                  {a.patient.name}
                </p>
                <p className="flex items-center gap-1.5 truncate text-xs text-ink-3">
                  <span className={cn('size-1.5 shrink-0 rounded-full', dentistDot(a.dentist.color))} aria-hidden />
                  {a.procedure.name} · {a.dentist.name}
                </p>
              </div>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
