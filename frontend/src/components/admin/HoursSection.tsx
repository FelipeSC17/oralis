'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import type { DayHours } from '@/lib/schemas/admin';
import { alertError, button, field } from '@/lib/ui';
import { LoadState, SectionHeader, Toggle, useAdmin, useAdminResource, useErrorHandler } from './shared';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
// Exibe de segunda a domingo.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Opções de horário em meia hora, das 06:00 às 22:00. */
const TIMES = Array.from({ length: 33 }, (_, i) => {
  const minutes = 6 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`;
});

function TimeSelect({ value, onChange, label, disabled }: { value: string; onChange: (v: string) => void; label: string; disabled?: boolean }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={cn(field, 'w-auto py-2 pr-8')}>
      {TIMES.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

export function HoursSection() {
  const { data, error, reload } = useAdminResource(adminApi.hours);
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [days, setDays] = useState<DayHours[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data) setDays(data);
  }, [data]);

  if (!days) return <LoadState error={error} onRetry={reload} />;

  const update = (weekday: number, patch: Partial<DayHours>) =>
    setDays(days.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      setDays(await adminApi.saveHours(days!));
      notify('Horário de funcionamento salvo. A agenda e a Bia já seguem o novo horário.');
    } catch (err) {
      setSaveError(handleError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <SectionHeader
        title="Horário de funcionamento"
        description="Dias e horários em que a clínica atende. Consultas já marcadas não são alteradas."
      />

      <ul className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
        {ORDER.map((weekday) => {
          const d = days.find((x) => x.weekday === weekday)!;
          const hasBreak = Boolean(d.breakStart && d.breakEnd);
          return (
            <li key={weekday} className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 bg-surface px-4 py-3.5', !d.open && 'bg-field/60')}>
              <div className="flex w-36 items-center gap-3">
                <Toggle checked={d.open} onChange={(open) => update(weekday, { open })} label={`${WEEKDAYS[weekday]} aberto`} />
                <span className={cn('font-semibold', d.open ? 'text-ink' : 'text-ink-3')}>{WEEKDAYS[weekday]}</span>
              </div>

              {d.open ? (
                <>
                  <div className="flex items-center gap-2 text-sm text-ink-2">
                    <TimeSelect value={d.opensAt} onChange={(v) => update(weekday, { opensAt: v })} label={`${WEEKDAYS[weekday]}: abre às`} />
                    até
                    <TimeSelect value={d.closesAt} onChange={(v) => update(weekday, { closesAt: v })} label={`${WEEKDAYS[weekday]}: fecha às`} />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink-2">
                    <input
                      type="checkbox"
                      checked={hasBreak}
                      onChange={(e) =>
                        update(weekday, e.target.checked ? { breakStart: '12:00', breakEnd: '13:00' } : { breakStart: null, breakEnd: null })
                      }
                      className="size-4 accent-lav-500"
                    />
                    Intervalo
                  </label>
                  {hasBreak && (
                    <div className="flex items-center gap-2 text-sm text-ink-2">
                      <TimeSelect value={d.breakStart!} onChange={(v) => update(weekday, { breakStart: v })} label={`${WEEKDAYS[weekday]}: intervalo começa`} />
                      até
                      <TimeSelect value={d.breakEnd!} onChange={(v) => update(weekday, { breakEnd: v })} label={`${WEEKDAYS[weekday]}: intervalo termina`} />
                    </div>
                  )}
                </>
              ) : (
                <span className="text-sm text-ink-3">Fechado</span>
              )}
            </li>
          );
        })}
      </ul>

      {saveError && (
        <p role="alert" className={`${alertError} mt-5`}>
          {saveError}
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={save} disabled={saving} className={button.dark}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Salvar horários
        </button>
      </div>
    </section>
  );
}
