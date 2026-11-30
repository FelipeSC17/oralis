'use client';

import { useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { dentistDot } from '@/components/agenda/appearance';
import { Modal } from '@/components/ui/Modal';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/dates';
import { DENTIST_COLORS, type AdminDentist } from '@/lib/schemas/admin';
import { alertError, button, chip, field } from '@/lib/ui';
import { Field, LoadState, SectionHeader, Toggle, useAdmin, useAdminResource, useErrorHandler } from './shared';

const COLOR_NAMES: Record<string, string> = { sky: 'Azul', emerald: 'Verde', amber: 'Âmbar', violet: 'Violeta', rose: 'Rosa' };

function DentistForm({ initial, onSaved, onCancel }: { initial?: AdminDentist; onSaved: (d: AdminDentist) => void; onCancel: () => void }) {
  const handleError = useErrorHandler();
  const [draft, setDraft] = useState({
    name: initial?.name ?? '',
    specialty: initial?.specialty ?? '',
    color: initial?.color ?? 'sky',
    active: initial?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(initial ? await adminApi.updateDentist(initial.id, draft) : await adminApi.createDentist(draft));
    } catch (err) {
      setError(handleError(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Nome" hint='Como aparece para o paciente, ex.: "Dra. Beatriz Rocha".'>
        {(p) => <input {...p} className={field} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} />}
      </Field>
      <Field label="Especialidade">
        {(p) => <input {...p} className={field} value={draft.specialty} onChange={(e) => setDraft({ ...draft, specialty: e.target.value })} maxLength={80} />}
      </Field>
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Cor na agenda</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DENTIST_COLORS.map((color) => (
            <label
              key={color}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 transition',
                draft.color === color ? 'bg-lav-50 font-semibold text-ink ring-lav-400' : 'bg-surface text-ink-2 ring-line hover:ring-lav-200',
              )}
            >
              <input type="radio" name="color" value={color} checked={draft.color === color} onChange={() => setDraft({ ...draft, color })} className="sr-only" />
              <span className={cn('size-3 rounded-full', dentistDot(color))} aria-hidden />
              {COLOR_NAMES[color]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center justify-between gap-4 rounded-2xl bg-field p-4 text-sm">
        <span>
          <span className="block font-semibold text-ink">Atendendo</span>
          <span className="text-xs text-ink-3">Desativado: não recebe novas consultas.</span>
        </span>
        <Toggle checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Dentista atendendo" />
      </label>

      {error && (
        <p role="alert" className={alertError}>
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className={button.ghost}>
          Cancelar
        </button>
        <button type="submit" disabled={busy} className={button.dark}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {initial ? 'Salvar' : 'Cadastrar'}
        </button>
      </div>
    </form>
  );
}

export function DentistsSection() {
  const { data, setData, error, reload } = useAdminResource(adminApi.dentists);
  const { notify } = useAdmin();
  const [editing, setEditing] = useState<AdminDentist | 'new' | null>(null);

  function saved(d: AdminDentist) {
    setData((list) => [...(list ?? []).filter((x) => x.id !== d.id), d].sort((a, b) => a.name.localeCompare(b.name)));
    notify(editing === 'new' ? `${d.name} cadastrado(a).` : `${d.name} atualizado(a).`);
    setEditing(null);
  }

  return (
    <section>
      <SectionHeader
        title="Dentistas"
        description="Quem atende na clínica. A Bia oferece horários de acordo com a agenda de cada um."
        actions={
          <button type="button" onClick={() => setEditing('new')} className={button.dark}>
            <Plus className="size-4" aria-hidden />
            Novo dentista
          </button>
        }
      />

      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((d) => (
            <li key={d.id} className={cn('flex items-center gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line', !d.active && 'opacity-60')}>
              <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-200 to-blush-100 text-sm font-bold text-lav-700">
                {initials(d.name)}
                <span className={cn('absolute bottom-0 right-0 size-3.5 rounded-full ring-2 ring-white', dentistDot(d.color))} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{d.name}</p>
                <p className="truncate text-xs text-ink-3">{d.specialty}</p>
                {!d.active && <span className={`${chip} mt-1 bg-field text-ink-3`}>Inativo</span>}
              </div>
              <button type="button" onClick={() => setEditing(d)} aria-label={`Editar ${d.name}`} className={button.icon}>
                <Pencil className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Novo dentista' : 'Editar dentista'}>
        {editing !== null && <DentistForm initial={editing === 'new' ? undefined : editing} onSaved={saved} onCancel={() => setEditing(null)} />}
      </Modal>
    </section>
  );
}
