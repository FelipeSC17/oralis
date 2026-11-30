'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { agendaApi } from '@/lib/agenda-api';
import { formatPrice } from '@/lib/dates';
import type { Appointment, Availability, Clinic } from '@/lib/schemas/agenda';
import { alertError, button, field, label as labelClass } from '@/lib/ui';

const inputClass = field;

interface Props {
  clinic: Clinic;
  /** Quando informado, o formulário remarca esta consulta em vez de criar uma nova. */
  appointment?: Appointment;
  initialDate?: string;
  initialTime?: string;
  onSaved: (appointment: Appointment) => void;
  onCancel: () => void;
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function AppointmentForm({ clinic, appointment, initialDate, initialTime, onSaved, onCancel }: Props) {
  const id = useId();
  const isReschedule = Boolean(appointment);

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [procedureId, setProcedureId] = useState(appointment?.procedure.id ?? clinic.procedures[0]?.id ?? '');
  const [dentistId, setDentistId] = useState(appointment?.dentist.id ?? clinic.dentists[0]?.id ?? '');
  const [date, setDate] = useState(initialDate ?? appointment?.date ?? clinic.today);
  const [time, setTime] = useState(initialTime ?? appointment?.start ?? '');
  const [notes, setNotes] = useState('');

  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Busca os horários livres sempre que procedimento, dentista ou data mudam.
  useEffect(() => {
    if (!procedureId || !dentistId || !date) return;
    const controller = new AbortController();
    setLoadingSlots(true);
    agendaApi
      // Na remarcação, a própria consulta não bloqueia os horários dela.
      .availability({ date, procedureId, dentistId, ignoreAppointmentId: appointment?.id }, controller.signal)
      .then((result) => {
        setAvailability(result);
        setTime((current) => (result.slots.some((s) => s.time === current) ? current : (result.slots[0]?.time ?? '')));
      })
      .catch((err) => !controller.signal.aborted && setError(err.message))
      .finally(() => !controller.signal.aborted && setLoadingSlots(false));
    return () => controller.abort();
  }, [procedureId, dentistId, date, appointment?.id]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!time) return setError('Escolha um horário disponível');
    setSaving(true);
    try {
      const saved = appointment
        ? await agendaApi.reschedule(appointment.id, { date, time, dentistId })
        : await agendaApi.create({ patientName, patientPhone, procedureId, dentistId, date, time, notes: notes || undefined });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar');
    } finally {
      setSaving(false);
    }
  }

  const selectedProcedure = clinic.procedures.find((p) => p.id === procedureId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {isReschedule ? (
        <div className="rounded-2xl bg-lav-50 p-4 text-sm">
          <p className="font-bold text-ink">{appointment!.patient.name}</p>
          <p className="text-ink-2">{appointment!.procedure.name}</p>
        </div>
      ) : (
        <>
          <Field label="Nome do paciente" htmlFor={`${id}-name`}>
            <input
              id={`${id}-name`}
              className={inputClass}
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              maxLength={100}
              autoComplete="off"
              required
            />
          </Field>
          <Field label="Telefone (WhatsApp)" htmlFor={`${id}-phone`}>
            <input
              id={`${id}-phone`}
              className={inputClass}
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              placeholder="(11) 98765-4321"
              inputMode="tel"
              maxLength={20}
              required
            />
          </Field>
          <Field label="Procedimento" htmlFor={`${id}-procedure`}>
            <select id={`${id}-procedure`} className={inputClass} value={procedureId} onChange={(e) => setProcedureId(e.target.value)}>
              {clinic.procedures.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.durationMinutes} min
                </option>
              ))}
            </select>
            {selectedProcedure && (
              <p className="text-xs text-ink-3">{formatPrice(selectedProcedure.priceCents, selectedProcedure.priceFrom)}</p>
            )}
          </Field>
        </>
      )}

      <Field label="Dentista" htmlFor={`${id}-dentist`}>
        <select id={`${id}-dentist`} className={inputClass} value={dentistId} onChange={(e) => setDentistId(e.target.value)}>
          {clinic.dentists.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} — {d.specialty}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data" htmlFor={`${id}-date`}>
          <input
            id={`${id}-date`}
            type="date"
            className={inputClass}
            value={date}
            min={clinic.today}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        <Field label="Horário" htmlFor={`${id}-time`}>
          <select
            id={`${id}-time`}
            className={inputClass}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            disabled={loadingSlots || !availability?.slots.length}
            aria-describedby={`${id}-time-hint`}
          >
            {availability?.slots.map((s) => (
              <option key={s.time} value={s.time}>
                {s.time}
              </option>
            ))}
          </select>
          <p id={`${id}-time-hint`} className="text-xs text-ink-3" aria-live="polite">
            {loadingSlots
              ? 'Buscando horários livres...'
              : availability?.closed
                ? 'A clínica não abre neste dia'
                : availability && availability.slots.length === 0
                  ? 'Nenhum horário livre nesta data'
                  : `${availability?.slots.length ?? 0} horários livres`}
          </p>
        </Field>
      </div>

      {!isReschedule && (
        <Field label="Observações (opcional)" htmlFor={`${id}-notes`}>
          <textarea
            id={`${id}-notes`}
            className={inputClass}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
          />
        </Field>
      )}

      {error && (
        <p role="alert" className={alertError}>
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className={button.ghost}>
          Voltar
        </button>
        <button
          type="submit"
          disabled={saving || loadingSlots || !time}
          className={button.dark}
        >
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {isReschedule ? 'Remarcar' : 'Agendar'}
        </button>
      </div>
    </form>
  );
}
