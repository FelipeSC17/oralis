'use client';

import { useState } from 'react';
import { FlaskConical, Headset, Loader2, Trash2, UserRound, type LucideIcon } from 'lucide-react';
import { AtendimentoView } from '@/components/atendimento/AtendimentoView';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import { button } from '@/lib/ui';
import { ChatSideColumn } from './ChatSideColumn';
import { ChatSimulator } from './ChatSimulator';

const VIEWS: { id: 'paciente' | 'recepcao'; label: string; icon: LucideIcon }[] = [
  { id: 'paciente', label: 'Falar como paciente', icon: UserRound },
  { id: 'recepcao', label: 'Acompanhar como recepção', icon: Headset },
];

/** Faixa fixa no topo: deixa claro que é teste, quanto custa e permite limpar na hora. */
function TestModeBanner() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [result, setResult] = useState('');

  async function clear() {
    if (!window.confirm('Apagar agora todas as conversas e consultas de teste?')) return;
    setState('busy');
    try {
      const r = await adminApi.clearSimulator();
      setResult(`${r.conversations} conversa(s) e ${r.appointments} consulta(s) de teste apagadas.`);
      setState('done');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setResult(err instanceof Error ? err.message : 'Não foi possível apagar agora');
      setState('error');
    }
  }

  return (
    <div role="note" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-warn/10 px-4 py-3 ring-1 ring-warn/25">
      <FlaskConical className="size-5 shrink-0 text-warn" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold text-ink">Modo de teste: nada aqui vai para pacientes</p>
        <p className="text-ink-2">
          Consultas marcadas aqui aparecem na agenda com a etiqueta &quot;Teste&quot;, ficam fora dos números e são apagadas sozinhas no fim do dia.
          Cada mensagem usa a IA como uma conversa real.
        </p>
        {state !== 'idle' && state !== 'busy' && (
          <p role="status" className={cn('mt-1 font-semibold', state === 'error' ? 'text-bad' : 'text-good')}>
            {result}
          </p>
        )}
      </div>
      <button type="button" onClick={clear} disabled={state === 'busy'} className={cn(button.ghost, 'px-4 py-2 text-sm')}>
        {state === 'busy' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
        Apagar testes agora
      </button>
    </div>
  );
}

/** Área de teste: nada daqui vai para o WhatsApp. */
export function SimuladorView() {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('paciente');

  return (
    <>
      <TestModeBanner />
      <div role="group" aria-label="Modo do simulador" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-white/50 p-1 ring-1 ring-white/70 backdrop-blur">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn('inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition', view === id ? 'bg-night text-white shadow' : 'text-ink-2 hover:text-ink')}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {view === 'paciente' ? (
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
          <ErrorBoundary name="Chat">
            <ChatSimulator />
          </ErrorBoundary>
          <ChatSideColumn />
        </div>
      ) : (
        <ErrorBoundary name="Conversas do simulador">
          <AtendimentoView channel="simulador" emptyMessage="Nenhuma conversa simulada ainda." />
        </ErrorBoundary>
      )}
    </>
  );
}
