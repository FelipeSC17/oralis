'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDayMonth, formatWeekday, minutesToTime, timeToMinutes } from '@/lib/dates';
import type { Appointment, Week } from '@/lib/schemas/agenda';
import { dentistDot, STATUS_LABEL } from './appearance';

const SLOT_MINUTES = 30;
const SLOT_HEIGHT = 44; // px por bloco de 30 min

interface WeekGridProps {
  week: Week;
  onSelectAppointment: (appointment: Appointment) => void;
  /** Clique em um horário vazio (atalho para novo agendamento). */
  onSelectSlot: (date: string, time: string) => void;
  /** Consulta que acabou de mudar (recebe um destaque pulsante). */
  highlightId?: string | null;
}

/**
 * Distribui consultas que se sobrepõem em "faixas" lado a lado.
 * Só as consultas de um mesmo grupo sobreposto dividem a largura;
 * as demais do dia continuam com a coluna inteira.
 */
function layoutDay(appointments: Appointment[]) {
  const sorted = [...appointments].sort((a, b) => a.start.localeCompare(b.start));
  const placed: { appointment: Appointment; lane: number; lanes: number }[] = [];

  let group: { appointment: Appointment; lane: number }[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;

  const closeGroup = () => {
    for (const item of group) placed.push({ ...item, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
  };

  for (const a of sorted) {
    const start = timeToMinutes(a.start);
    const end = timeToMinutes(a.end);
    if (start >= groupEnd) closeGroup();

    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = end;
    group.push({ appointment: a, lane });
    groupEnd = Math.max(groupEnd, end);
  }
  closeGroup();

  return placed;
}

export function WeekGrid({ week, onSelectAppointment, onSelectSlot, highlightId }: WeekGridProps) {
  // Mostra segunda a sábado, e domingo só se a clínica abrir ou houver consulta.
  const days = week.days.filter(
    (d) => d.weekday !== 0 || d.hours || week.appointments.some((a) => a.date === d.date),
  );

  const openDays = days.filter((d) => d.hours);
  const gridStart = Math.min(...openDays.map((d) => timeToMinutes(d.hours!.opensAt)), 8 * 60);
  const gridEnd = Math.max(...openDays.map((d) => timeToMinutes(d.hours!.closesAt)), 18 * 60);
  const slots = Array.from({ length: (gridEnd - gridStart) / SLOT_MINUTES }, (_, i) => gridStart + i * SLOT_MINUTES);
  const toY = (minutes: number) => ((minutes - gridStart) / SLOT_MINUTES) * SLOT_HEIGHT;
  const height = slots.length * SLOT_HEIGHT;

  return (
    <div className="glass-card overflow-hidden p-2 sm:p-3">
      {/* Rolagem horizontal só dentro da grade em telas pequenas */}
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[760px]"
          style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(110px, 1fr))` }}
          role="grid"
          aria-label="Agenda da semana"
        >
          {/* Cabeçalho */}
          <div className="sticky left-0 z-20 bg-surface" />
          {days.map((day) => {
            const isToday = day.date === week.today;
            return (
              <div key={day.date} role="columnheader" className="px-1 pb-3 pt-1 text-center">
                <div
                  className={cn(
                    'mx-auto flex max-w-24 flex-col items-center rounded-2xl py-2',
                    isToday ? 'bg-gradient-to-b from-night-2 to-night text-white shadow-[0_12px_24px_-12px_rgb(30_26_43/0.8)]' : 'text-ink',
                  )}
                >
                  <span className={cn('text-xs font-medium capitalize', isToday ? 'text-white/70' : 'text-ink-3')}>
                    {formatWeekday(day.date)}
                  </span>
                  <span className="text-lg font-bold">{formatDayMonth(day.date)}</span>
                </div>
                {!day.hours && <p className="mt-1 text-[11px] text-ink-3">Fechado</p>}
              </div>
            );
          })}

          {/* Coluna de horários */}
          <div className="sticky left-0 z-10 bg-surface" style={{ height }} aria-hidden>
            {slots.map((minutes) => (
              <div key={minutes} className="relative" style={{ height: SLOT_HEIGHT }}>
                {minutes % 60 === 0 && (
                  <span className={cn('absolute right-2 text-[11px] font-medium text-ink-3', minutes === gridStart ? 'top-1' : '-top-2')}>
                    {minutesToTime(minutes)}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Colunas dos dias */}
          {days.map((day) => {
            const dayAppointments = week.appointments.filter((a) => a.date === day.date);
            const placed = layoutDay(dayAppointments);
            const h = day.hours;
            const closedRanges: { from: number; to: number; label?: string }[] = h
              ? [
                  { from: gridStart, to: timeToMinutes(h.opensAt) },
                  { from: timeToMinutes(h.closesAt), to: gridEnd },
                  ...(h.breakStart && h.breakEnd
                    ? [{ from: timeToMinutes(h.breakStart), to: timeToMinutes(h.breakEnd), label: 'Almoço' }]
                    : []),
                ]
              : [{ from: gridStart, to: gridEnd }];

            return (
              <div
                key={day.date}
                role="gridcell"
                aria-label={`${formatWeekday(day.date)} ${formatDayMonth(day.date)}: ${dayAppointments.length} consulta(s)`}
                className={cn(
                  'relative cursor-pointer border-l border-line',
                  day.date === week.today && 'bg-lav-50/70',
                )}
                style={{
                  height,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${SLOT_HEIGHT - 1}px, #efecf4 ${SLOT_HEIGHT - 1}px, #efecf4 ${SLOT_HEIGHT}px)`,
                }}
                onClick={(e) => {
                  if (!h || e.target !== e.currentTarget) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  const minutes = gridStart + Math.floor(y / SLOT_HEIGHT) * SLOT_MINUTES;
                  onSelectSlot(day.date, minutesToTime(minutes));
                }}
              >
                {closedRanges
                  .filter((r) => r.to > r.from)
                  .map((r) => (
                    <div
                      key={r.from}
                      className="pointer-events-none absolute inset-x-0 flex items-center justify-center bg-[repeating-linear-gradient(135deg,#f3f0f8_0,#f3f0f8_6px,transparent_6px,transparent_12px)]"
                      style={{ top: toY(r.from), height: toY(r.to) - toY(r.from) }}
                      aria-hidden
                    >
                      {r.label && <span className="rounded-full bg-surface px-2 text-[11px] font-medium text-ink-3">{r.label}</span>}
                    </div>
                  ))}

                {placed.map(({ appointment: a, lane, lanes }, i) => {
                  const top = toY(timeToMinutes(a.start));
                  const blockHeight = toY(timeToMinutes(a.end)) - top - 3;
                  const isBia = a.source === 'bia';
                  return (
                    <motion.button
                      key={a.id}
                      type="button"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.25, delay: i * 0.03 }}
                      onClick={() => onSelectAppointment(a)}
                      aria-label={`${a.start} às ${a.end}: ${a.patient.name}, ${a.procedure.name}, ${a.dentist.name}. ${STATUS_LABEL[a.status]}.${isBia ? ' Marcado pela Bia.' : ''}${a.isTest ? ' Consulta de teste.' : ''}`}
                      className={cn(
                        'absolute overflow-hidden rounded-xl border-l-[3px] py-1 pl-2 pr-1.5 text-left text-xs shadow-[0_1px_2px_rgb(30_26_43/0.05)] transition hover:z-10 hover:-translate-y-px hover:shadow-md',
                        isBia ? 'border-lav-500 bg-lav-100 ring-1 ring-lav-200' : 'border-ink-3/50 bg-surface ring-1 ring-line',
                        a.status === 'concluido' && 'opacity-60',
                        a.status === 'faltou' && 'opacity-45 line-through',
                        a.isTest && 'border-dashed opacity-75',
                        a.id === highlightId && 'z-10 animate-pulse ring-2 ring-good',
                      )}
                      style={{
                        top: top + 1,
                        height: blockHeight,
                        left: `calc(${(lane / lanes) * 100}% + 3px)`,
                        width: `calc(${100 / lanes}% - 6px)`,
                      }}
                    >
                      <span className="flex items-center gap-1 font-bold text-ink">
                        {isBia && <Sparkles className="size-3 shrink-0 text-lav-500" aria-hidden />}
                        {a.status === 'confirmado' && <CheckCircle2 className="size-3 shrink-0 text-good" aria-hidden />}
                        <span className="truncate">{a.patient.name}</span>
                        {a.isTest && <span className="shrink-0 rounded bg-warn/15 px-1 text-[9px] font-bold uppercase text-warn">Teste</span>}
                      </span>
                      {blockHeight > 30 && <span className="block truncate text-ink-2">{a.procedure.name}</span>}
                      {blockHeight > 56 && (
                        <span className="mt-0.5 flex items-center gap-1 truncate text-ink-3">
                          <span className={cn('size-1.5 shrink-0 rounded-full', dentistDot(a.dentist.color))} aria-hidden />
                          {a.start}–{a.end}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
