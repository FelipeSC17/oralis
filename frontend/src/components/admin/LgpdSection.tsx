'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Download, Loader2, Search, Trash2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { formatPhone } from '@/lib/dates';
import { alertError, button, field } from '@/lib/ui';
import { SectionHeader, useAdmin, useErrorHandler } from './shared';

type Patient = Awaited<ReturnType<typeof adminApi.searchPatients>>[number];

/**
 * Pedidos de pacientes pela LGPD (art. 18): entregar uma cópia dos dados ou apagá-los.
 * A clínica é a responsável (controladora) e tem 15 dias para responder.
 */
export function LgpdSection() {
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<Patient[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e: FormEvent) {
    e.preventDefault();
    setBusy('busca');
    setError(null);
    try {
      setResults(await adminApi.searchPatients(term.trim()));
    } catch (err) {
      setError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  async function download(p: Patient) {
    setBusy(p.id);
    setError(null);
    try {
      const data = await adminApi.exportPatient(p.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dados-${p.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Arquivo baixado. Envie para o paciente por um canal seguro.');
    } catch (err) {
      setError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  async function erase(p: Patient) {
    setBusy(p.id);
    setError(null);
    try {
      const r = await adminApi.erasePatient(p.id);
      setResults((list) => list?.filter((x) => x.id !== p.id) ?? null);
      setConfirmId(null);
      notify(`Dados de ${p.name} apagados (${r.conversations} conversa(s), ${r.cancelled} consulta(s) futura(s) desmarcada(s)).`);
    } catch (err) {
      setError(handleError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <SectionHeader
        title="Pacientes (LGPD)"
        description="Quando um paciente pedir uma cópia dos dados dele ou pedir para apagá-los, faça aqui. A clínica tem até 15 dias para atender."
      />

      <form onSubmit={search} className="flex flex-wrap gap-2">
        <label htmlFor="lgpd-busca" className="sr-only">
          Nome ou WhatsApp do paciente
        </label>
        <input
          id="lgpd-busca"
          className={`${field} min-w-0 flex-1`}
          placeholder="Nome ou WhatsApp do paciente"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          maxLength={80}
        />
        <button type="submit" disabled={term.trim().length < 2 || busy === 'busca'} className={button.dark}>
          {busy === 'busca' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          Buscar
        </button>
      </form>

      {error && (
        <p role="alert" className={`${alertError} mt-4`}>
          {error}
        </p>
      )}

      {results && (
        <ul className="mt-5 space-y-3">
          {results.length === 0 && <li className="text-sm text-ink-3">Nenhum paciente encontrado.</li>}
          {results.map((p) => (
            <li key={p.id} className="rounded-2xl bg-surface p-4 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">{p.name}</p>
                  <p className="text-xs text-ink-3">
                    {formatPhone(p.phone)} · {p.appointments} consulta(s) · {p.conversations} conversa(s)
                  </p>
                </div>
                <button type="button" onClick={() => download(p)} disabled={busy === p.id} className={`${button.ghost} px-4 py-2 text-sm`}>
                  <Download className="size-4" aria-hidden />
                  Baixar dados
                </button>
                {confirmId !== p.id && (
                  <button
                    type="button"
                    onClick={() => setConfirmId(p.id)}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-bad ring-1 ring-bad/25 hover:bg-bad/8"
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Apagar dados
                  </button>
                )}
              </div>
              {confirmId === p.id && (
                <div role="alertdialog" aria-label={`Apagar os dados de ${p.name}`} className="mt-3 rounded-2xl bg-bad/5 p-4 ring-1 ring-bad/20">
                  <p className="text-sm text-ink-2">
                    Isto apaga as conversas e mensagens, desmarca as consultas futuras e tira o nome e o telefone das consultas antigas.{' '}
                    <strong className="text-ink">Não dá para desfazer.</strong> Se precisar, baixe os dados antes.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => erase(p)}
                      disabled={busy === p.id}
                      className="inline-flex items-center gap-2 rounded-full bg-bad px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {busy === p.id && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      Sim, apagar
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className={button.ghost}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs text-ink-3">
        Os pacientes são informados sobre esses direitos na{' '}
        <Link href="/privacidade#direitos" className="font-semibold text-lav-700 hover:underline" target="_blank">
          Política de Privacidade
        </Link>
        . Cada pedido atendido fica no Registro de atividades.
      </p>
    </section>
  );
}
