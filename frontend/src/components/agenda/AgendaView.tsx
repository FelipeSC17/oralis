'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Plus, RotateCcw, Sparkles, TriangleAlert } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useClinic, useWeek } from '@/hooks/useAgenda';
import { useRealtimeEvent } from '@/hooks/useRealtime';
import { addDays, formatWeekRange, startOfWeek } from '@/lib/dates';
import { RealtimeEvent } from '@/lib/realtime';
import { button } from '@/lib/ui';
import { appointmentChangeSchema, type Appointment, type AppointmentChange } from '@/lib/schemas/agenda';
import { AppointmentDetails } from './AppointmentDetails';
import { AppointmentForm } from './AppointmentForm';
import { WeekGrid } from './WeekGrid';
import { dentistDot } from './appearance';

const formatDate = (date: string) => date.split('-').reverse().join('/');

/** Texto do aviso quando outra tela (ou a Bia) muda a agenda. */
function describeChange({ action, appointment: a }: AppointmentChange): string {
  const who = a.source === 'bia' && action === 'created' ? '✨ A Bia agendou' : 'Agenda atualizada:';
  const when = `${formatDate(a.date)} às ${a.start}`;
  if (action === 'created') return `${who} ${a.patient.name} — ${a.procedure.name}, ${when}.`;
  if (action === 'rescheduled') return `Agenda atualizada: consulta de ${a.patient.name} remarcada para ${when}.`;
  if (action === 'confirmed') return `✓ ${a.patient.name} confirmou presença na consulta de ${when}.`;
  if (action === 'attended') return `${a.patient.name} compareceu à consulta de ${when}.`;
  if (action === 'missed') return `${a.patient.name} faltou à consulta de ${when}.`;
  return `Agenda atualizada: consulta de ${a.patient.name} (${when}) foi cancelada.`;
}

type Panel =
  | { kind: 'closed' }
  | { kind: 'new'; date?: string; time?: string }
  | { kind: 'details'; appointment: Appointment }
  | { kind: 'reschedule'; appointment: Appointment };

export function AgendaView() {
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const week = useWeek(weekStart);
  const clinic = useClinic();
  const [panel, setPanel] = useState<Panel>({ kind: 'closed' });
  const [notice, setNotice] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // Atalho "Novo agendamento" do topo (/agenda?novo=1): abre o formulário assim que a clínica carregar.
  useEffect(() => {
    if (!clinic.data || !window.location.search.includes('novo=1')) return;
    setPanel({ kind: 'new' });
    window.history.replaceState(null, '', window.location.pathname);
  }, [clinic.data]);

  // Aviso e destaque somem sozinhos depois de alguns segundos.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  // Tempo real: qualquer mudança feita em outra tela (ou pela Bia) chega aqui.
  useRealtimeEvent(
    RealtimeEvent.AgendaUpdated,
    (payload) => {
      const parsed = appointmentChangeSchema.safeParse(payload);
      if (!parsed.success) return;
      const change = parsed.data;

      week.reload();
      setNotice(describeChange(change));
      if (change.action !== 'cancelled') setHighlightId(change.appointment.id);

      // Se a consulta estiver aberta na janela de detalhes, mostra a versão nova.
      setPanel((current) => {
        if (current.kind !== 'details' || current.appointment.id !== change.appointment.id) return current;
        return change.action === 'cancelled' ? { kind: 'closed' } : { kind: 'details', appointment: change.appointment };
      });
    },
    // Ao reconectar, busca de novo o que pode ter mudado enquanto a conexão caiu.
    week.reload,
  );

  const current = week.data?.weekStart ?? null;
  const goTo = (offset: number) => current && setWeekStart(addDays(current, offset));
  const goToday = () => week.data && setWeekStart(startOfWeek(week.data.today));
  const isCurrentWeek = week.data ? week.data.weekStart === startOfWeek(week.data.today) : true;

  function afterChange(message: string, appointment?: Appointment) {
    setPanel({ kind: 'closed' });
    setNotice(message);
    // Leva a agenda até a semana da consulta criada/remarcada.
    if (appointment && current && startOfWeek(appointment.date) !== current) {
      setWeekStart(startOfWeek(appointment.date));
    } else {
      week.reload();
    }
  }

  const modalTitle =
    panel.kind === 'new' ? 'Novo agendamento' : panel.kind === 'reschedule' ? 'Remarcar consulta' : 'Detalhes da consulta';

  return (
    <div className="space-y-4">
      {/* Barra de controles */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => goTo(-7)} disabled={!current} aria-label="Semana anterior" className={button.icon}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={goToday}
            disabled={isCurrentWeek}
            className="rounded-full bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-sm ring-1 ring-line hover:bg-field disabled:opacity-40"
          >
            Hoje
          </button>
          <button type="button" onClick={() => goTo(7)} disabled={!current} aria-label="Próxima semana" className={button.icon}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <p className="text-base font-bold text-ink" aria-live="polite">
            {current ? formatWeekRange(current) : 'Carregando...'}
          </p>
          {week.loading && week.data && <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Atualizando" />}
        </div>

        <button type="button" onClick={() => setPanel({ kind: 'new' })} disabled={!clinic.data} className={button.dark}>
          <Plus className="size-4" aria-hidden />
          Novo agendamento
        </button>
      </div>

      {/* Legenda */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-6 items-center justify-center rounded-[6px] border-l-[3px] border-lav-500 bg-lav-100 ring-1 ring-lav-200">
            <Sparkles className="size-2.5 text-lav-500" aria-hidden />
          </span>
          Marcado pela Bia (IA)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-4 w-6 rounded-[6px] border-l-[3px] border-ink-3/50 bg-surface ring-1 ring-line" aria-hidden />
          Marcado pela recepção
        </span>
        {clinic.data?.dentists.map((d) => (
          <span key={d.id} className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${dentistDot(d.color)}`} aria-hidden />
            {d.name}
          </span>
        ))}
      </div>

      {notice && (
        <p role="status" className="card-dark px-5 py-3 text-sm font-medium">
          {notice}
        </p>
      )}

      {/* Grade */}
      {week.data ? (
        <WeekGrid
          week={week.data}
          highlightId={highlightId}
          onSelectAppointment={(appointment) => setPanel({ kind: 'details', appointment })}
          onSelectSlot={(date, time) => clinic.data && setPanel({ kind: 'new', date, time })}
        />
      ) : week.error ? (
        <div role="alert" className="glass-card flex flex-col items-center gap-3 p-10 text-center">
          <TriangleAlert className="size-7 text-bad" aria-hidden />
          <p className="font-bold text-ink">Não foi possível carregar a agenda</p>
          <p className="text-sm text-ink-2">{week.error}</p>
          <button type="button" onClick={week.reload} className={button.lavender}>
            <RotateCcw className="size-4" aria-hidden />
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="glass-card space-y-3 p-6" role="status" aria-label="Carregando agenda">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      )}

      {week.error && week.data && (
        <p role="alert" className="text-sm font-medium text-bad">
          Falha ao atualizar: {week.error}
        </p>
      )}

      <Modal open={panel.kind !== 'closed'} onClose={() => setPanel({ kind: 'closed' })} title={modalTitle}>
        {panel.kind === 'details' && (
          <AppointmentDetails
            appointment={panel.appointment}
            onReschedule={() => setPanel({ kind: 'reschedule', appointment: panel.appointment })}
            onCancelled={(a) => afterChange(`Consulta de ${a.patient.name} cancelada.`)}
          />
        )}
        {(panel.kind === 'new' || panel.kind === 'reschedule') && clinic.data && (
          <AppointmentForm
            clinic={clinic.data}
            appointment={panel.kind === 'reschedule' ? panel.appointment : undefined}
            initialDate={panel.kind === 'new' ? panel.date : undefined}
            initialTime={panel.kind === 'new' ? panel.time : undefined}
            onCancel={() =>
              setPanel(panel.kind === 'reschedule' ? { kind: 'details', appointment: panel.appointment } : { kind: 'closed' })
            }
            onSaved={(a) =>
              afterChange(
                panel.kind === 'reschedule'
                  ? `Consulta de ${a.patient.name} remarcada para ${a.date.split('-').reverse().join('/')} às ${a.start}.`
                  : `Consulta de ${a.patient.name} agendada para ${a.date.split('-').reverse().join('/')} às ${a.start}.`,
                a,
              )
            }
          />
        )}
      </Modal>
    </div>
  );
}
