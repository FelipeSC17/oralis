'use client';

import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Phone,
  Sparkles,
  Stethoscope,
  UserCheck,
  UserRound,
  UserX,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { agendaApi } from '@/lib/agenda-api';
import { formatLongDate, formatPhone } from '@/lib/dates';
import type { Appointment } from '@/lib/schemas/agenda';
import { alertError, button, field } from '@/lib/ui';
import { dentistDot, SOURCE_LABEL, STATUS_LABEL } from './appearance';

interface Props {
  appointment: Appointment;
  onReschedule: () => void;
  onCancelled: (appointment: Appointment) => void;
}

export function AppointmentDetails({ appointment: a, onReschedule, onCancelled }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      onCancelled(await agendaApi.cancel(a.id, reason || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível cancelar');
      setBusy(false);
    }
  }

  // Confirmar presença: a tela se atualiza sozinha pelo tempo real.
  const canConfirm = a.status === 'agendado' && new Date(a.startsAt).getTime() > Date.now();
  async function confirmPresence() {
    setBusy(true);
    setError(null);
    try {
      await agendaApi.confirm(a.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível confirmar');
    } finally {
      setBusy(false);
    }
  }

  // Depois do horário: a recepção registra se o paciente veio (conta como venda no dashboard) ou faltou.
  const isClosed = a.status === 'concluido' || a.status === 'faltou';
  const canRegisterAttendance = !isClosed && new Date(a.startsAt).getTime() <= Date.now();
  async function registerAttendance(attended: boolean) {
    setBusy(true);
    setError(null);
    try {
      await agendaApi.attendance(a.id, attended);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar');
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    { icon: UserRound, label: 'Paciente', value: a.patient.name },
    { icon: Phone, label: 'Telefone', value: formatPhone(a.patient.phone) },
    { icon: CalendarClock, label: 'Quando', value: `${formatLongDate(a.date)}, ${a.start} às ${a.end}` },
    { icon: Stethoscope, label: 'Procedimento', value: a.procedure.name },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
            a.source === 'bia' ? 'bg-lav-200 text-lav-700' : 'bg-field text-ink-2',
          )}
        >
          {a.source === 'bia' && <Sparkles className="size-3" aria-hidden />}
          {SOURCE_LABEL[a.source]}
        </span>
        {a.isTest && (
          <span className="rounded-full bg-warn/15 px-2.5 py-1 text-xs font-semibold text-warn" title="Marcada no Testar a Bia: some sozinha no fim do dia">
            Teste
          </span>
        )}
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-medium',
            a.status === 'confirmado' ? 'bg-good/10 text-good' : 'bg-field text-ink-2',
          )}
        >
          {STATUS_LABEL[a.status]}
        </span>
      </div>

      <dl className="space-y-3">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
            <div>
              <dt className="text-xs text-ink-3">{label}</dt>
              <dd className="text-sm font-semibold text-ink">{value}</dd>
            </div>
          </div>
        ))}
        <div className="flex items-start gap-3">
          <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', dentistDot(a.dentist.color))} aria-hidden />
          <div>
            <dt className="text-xs text-ink-3">Dentista</dt>
            <dd className="text-sm font-semibold text-ink">{a.dentist.name}</dd>
          </div>
        </div>
        {a.notes && (
          <div className="rounded-2xl bg-field p-3 text-sm text-ink-2">
            <dt className="sr-only">Observações</dt>
            <dd>{a.notes}</dd>
          </div>
        )}
      </dl>

      {error && (
        <p role="alert" className={alertError}>
          {error}
        </p>
      )}

      {isClosed ? (
        <p className="rounded-2xl bg-field px-4 py-3 text-sm text-ink-2">
          {a.status === 'concluido' ? '✓ Consulta realizada.' : 'Paciente não compareceu.'} Não há mais ações para esta consulta.
        </p>
      ) : canRegisterAttendance ? (
        <div className="space-y-3 rounded-2xl bg-lav-50 p-4 ring-1 ring-lav-100">
          <p className="text-sm font-semibold text-ink">O horário já passou. O paciente compareceu?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => registerAttendance(true)} disabled={busy} className={button.dark}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserCheck className="size-4" aria-hidden />}
              Compareceu
            </button>
            <button type="button" onClick={() => registerAttendance(false)} disabled={busy} className={button.ghost}>
              <UserX className="size-4" aria-hidden />
              Faltou
            </button>
          </div>
        </div>
      ) : confirming ? (
        <div className="space-y-3 rounded-2xl bg-bad/5 p-4">
          <p className="text-sm font-semibold text-bad">Cancelar esta consulta? O horário ficará livre.</p>
          <label className="block text-xs font-medium text-ink-2" htmlFor="cancel-reason">
            Motivo (opcional)
          </label>
          <input
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            className={field}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={button.ghost}>
              Não, manter
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className={button.danger}
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Sim, cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {canConfirm && (
            <button type="button" onClick={confirmPresence} disabled={busy} className={button.lavender}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
              Confirmar presença
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-bad hover:bg-bad/10"
          >
            <XCircle className="size-4" aria-hidden />
            Cancelar consulta
          </button>
          <button
            type="button"
            onClick={onReschedule}
            className={button.dark}
          >
            <CalendarClock className="size-4" aria-hidden />
            Remarcar
          </button>
        </div>
      )}
    </div>
  );
}
