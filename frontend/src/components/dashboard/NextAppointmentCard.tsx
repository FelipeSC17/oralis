'use client';

import Link from 'next/link';
import { ArrowUpRight, CalendarClock, Sparkles } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatLongDate } from '@/lib/dates';
import type { Appointment } from '@/lib/schemas/agenda';

/** Cartão preto de destaque com a próxima consulta (como o "Breakthrough Brainstorm" da referência). */
export function NextAppointmentCard({ appointment, loading }: { appointment: Appointment | null; loading: boolean }) {
  return (
    <section className="card-dark flex flex-col justify-between gap-4 p-5" aria-labelledby="next-title">
      <div className="flex items-center justify-between">
        <h2 id="next-title" className="text-sm font-semibold text-white/70">
          Próxima consulta
        </h2>
        <CalendarClock className="size-4 text-white/50" aria-hidden />
      </div>

      {loading ? (
        <Skeleton className="h-16 bg-white/10" />
      ) : appointment ? (
        <div className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-2 text-ink shadow-[0_12px_30px_-12px_rgb(0_0_0/0.6)]">
          <span className="tabular grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-200 to-lav-300 text-xs font-bold text-lav-700">
            {appointment.start}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 truncate text-sm font-bold">
              {appointment.source === 'bia' && <Sparkles className="size-3.5 shrink-0 text-lav-500" aria-label="Marcada pela Bia" />}
              {appointment.patient.name}
            </p>
            <p className="truncate text-xs text-ink-3">
              {appointment.procedure.name} · {formatLongDate(appointment.date).split(',')[0]}
            </p>
          </div>
          <Link
            href="/agenda"
            aria-label="Abrir a agenda"
            className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-night text-night transition hover:bg-night hover:text-white"
          >
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <p className="rounded-full bg-white/10 px-4 py-3 text-sm text-white/70">Nenhuma consulta marcada nesta semana.</p>
      )}
    </section>
  );
}
