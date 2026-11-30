'use client';

import { useState, type FormEvent } from 'react';
import { Clock, Loader2, Pencil, Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/dates';
import type { AdminProcedure } from '@/lib/schemas/admin';
import { alertError, button, chip, field } from '@/lib/ui';
import { centsToInput, Field, inputToCents, LoadState, SectionHeader, Toggle, useAdmin, useAdminResource, useErrorHandler } from './shared';

const DURATIONS = [30, 60, 90, 120, 150, 180, 240];

/** 30 → "30 minutos", 60 → "1 hora", 90 → "1h30", 120 → "2 horas" */
function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} minutos`;
  if (rest) return `${hours}h${rest}`;
  return `${hours} hora${hours > 1 ? 's' : ''}`;
}

type Draft = { name: string; description: string; durationMinutes: number; price: string; priceFrom: boolean; active: boolean };

const emptyDraft: Draft = { name: '', description: '', durationMinutes: 60, price: '', priceFrom: false, active: true };

function ProcedureForm({ initial, onSaved, onCancel }: { initial?: AdminProcedure; onSaved: (p: AdminProcedure) => void; onCancel: () => void }) {
  const handleError = useErrorHandler();
  const [draft, setDraft] = useState<Draft>(
    initial
      ? { ...initial, price: centsToInput(initial.priceCents) }
      : emptyDraft,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const priceCents = inputToCents(draft.price || '0');
    if (priceCents === null) return setError('Preço inválido. Use o formato 180,00');
    setBusy(true);
    setError(null);
    const input = {
      name: draft.name,
      description: draft.description,
      durationMinutes: draft.durationMinutes,
      priceCents,
      priceFrom: draft.priceFrom,
      active: draft.active,
    };
    try {
      onSaved(initial ? await adminApi.updateProcedure(initial.id, input) : await adminApi.createProcedure(input));
    } catch (err) {
      setError(handleError(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Nome do procedimento">
        {(p) => <input {...p} className={field} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} />}
      </Field>
      <Field label="Descrição" hint="A Bia usa este texto para explicar o procedimento ao paciente.">
        {(p) => (
          <textarea {...p} rows={3} className={field} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={400} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Duração">
          {(p) => (
            <select {...p} className={field} value={draft.durationMinutes} onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value) })}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {formatDuration(d)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Preço (R$)" hint="0 = gratuito">
          {(p) => (
            <input {...p} inputMode="decimal" placeholder="180,00" className={field} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} maxLength={12} />
          )}
        </Field>
      </div>
      <div className="space-y-3 rounded-2xl bg-field p-4">
        <label className="flex items-center justify-between gap-4 text-sm">
          <span>
            <span className="block font-semibold text-ink">Preço &quot;a partir de&quot;</span>
            <span className="text-xs text-ink-3">O valor final depende da avaliação.</span>
          </span>
          <Toggle checked={draft.priceFrom} onChange={(v) => setDraft({ ...draft, priceFrom: v })} label='Preço "a partir de"' />
        </label>
        <label className="flex items-center justify-between gap-4 text-sm">
          <span>
            <span className="block font-semibold text-ink">Ativo</span>
            <span className="text-xs text-ink-3">Desativado: some da agenda e a Bia deixa de oferecer.</span>
          </span>
          <Toggle checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Procedimento ativo" />
        </label>
      </div>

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

export function ProceduresSection() {
  const { data, setData, error, reload } = useAdminResource(adminApi.procedures);
  const { notify } = useAdmin();
  const [editing, setEditing] = useState<AdminProcedure | 'new' | null>(null);

  function saved(p: AdminProcedure) {
    setData((list) => {
      const others = (list ?? []).filter((x) => x.id !== p.id);
      return [...others, p].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
    });
    notify(editing === 'new' ? `"${p.name}" cadastrado.` : `"${p.name}" atualizado.`);
    setEditing(null);
  }

  return (
    <section>
      <SectionHeader
        title="Procedimentos e preços"
        description="O que a clínica oferece. A duração define o tamanho do horário na agenda; o preço é o que a Bia informa."
        actions={
          <button type="button" onClick={() => setEditing('new')} className={button.dark}>
            <Plus className="size-4" aria-hidden />
            Novo procedimento
          </button>
        }
      />

      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
          {data.map((p) => (
            <li key={p.id} className={cn('flex items-center gap-4 bg-surface px-4 py-3.5 transition hover:bg-lav-50/50', !p.active && 'opacity-60')}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {p.name}
                  {!p.active && <span className={`${chip} bg-field text-ink-3`}>Inativo</span>}
                </p>
                <p className="truncate text-xs text-ink-3">{p.description}</p>
              </div>
              <span className="hidden items-center gap-1 text-xs font-medium text-ink-2 sm:inline-flex">
                <Clock className="size-3.5" aria-hidden />
                {p.durationMinutes} min
              </span>
              <span className="w-32 shrink-0 text-right leading-tight">
                {p.priceFrom && p.priceCents > 0 && <span className="block text-[11px] font-medium text-ink-3">a partir de</span>}
                <span className="tabular text-sm font-bold text-ink">
                  {p.priceCents === 0 ? 'Gratuito' : formatPrice(p.priceCents, false)}
                </span>
              </span>
              <button type="button" onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`} className={button.icon}>
                <Pencil className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Novo procedimento' : 'Editar procedimento'}
      >
        {editing !== null && (
          <ProcedureForm initial={editing === 'new' ? undefined : editing} onSaved={saved} onCancel={() => setEditing(null)} />
        )}
      </Modal>
    </section>
  );
}
