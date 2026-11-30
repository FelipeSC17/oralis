'use client';

import { useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import type { Insurance } from '@/lib/schemas/admin';
import { alertError, button, field } from '@/lib/ui';
import { LoadState, SectionHeader, Toggle, useAdmin, useAdminResource, useErrorHandler } from './shared';

export function InsurancesSection() {
  const { data, setData, error, reload } = useAdminResource(adminApi.insurances);
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const sort = (list: Insurance[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy('new');
    setActionError(null);
    try {
      const created = await adminApi.createInsurance(name);
      setData((list) => sort([...(list ?? []), created]));
      setName('');
      notify(`Convênio "${created.name}" adicionado.`);
    } catch (err) {
      setActionError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  async function toggle(item: Insurance) {
    setBusy(item.id);
    setActionError(null);
    try {
      const updated = await adminApi.updateInsurance(item.id, { name: item.name, active: !item.active });
      setData((list) => (list ?? []).map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setActionError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: Insurance) {
    if (!window.confirm(`Remover o convênio "${item.name}"?`)) return;
    setBusy(item.id);
    setActionError(null);
    try {
      await adminApi.deleteInsurance(item.id);
      setData((list) => (list ?? []).filter((x) => x.id !== item.id));
      notify(`Convênio "${item.name}" removido.`);
    } catch (err) {
      setActionError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <SectionHeader
        title="Convênios"
        description='Planos aceitos. A Bia confirma ao paciente apenas os convênios ativos; sem nenhum, ela informa que o atendimento é particular.'
      />

      <form onSubmit={add} className="mb-5 flex flex-wrap gap-2">
        <label htmlFor="new-insurance" className="sr-only">
          Nome do convênio
        </label>
        <input
          id="new-insurance"
          className={cn(field, 'max-w-sm flex-1')}
          placeholder="Ex.: Porto Seguro Odonto"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
        <button type="submit" disabled={busy === 'new' || !name.trim()} className={button.dark}>
          {busy === 'new' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          Adicionar
        </button>
      </form>

      {actionError && (
        <p role="alert" className={`${alertError} mb-4`}>
          {actionError}
        </p>
      )}

      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-lav-200 p-6 text-center text-sm text-ink-3">Nenhum convênio cadastrado.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-line">
              <Toggle checked={item.active} onChange={() => toggle(item)} label={`${item.name} ativo`} disabled={busy === item.id} />
              <span className={cn('flex-1 truncate font-semibold', item.active ? 'text-ink' : 'text-ink-3 line-through')}>{item.name}</span>
              <button
                type="button"
                onClick={() => remove(item)}
                disabled={busy === item.id}
                aria-label={`Remover ${item.name}`}
                className="grid size-9 place-items-center rounded-full text-ink-3 transition hover:bg-bad/8 hover:text-bad"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
