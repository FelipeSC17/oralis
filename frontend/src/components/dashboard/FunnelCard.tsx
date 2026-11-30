'use client';

import { motion } from 'framer-motion';

export interface FunnelStep {
  label: string;
  value: number;
}

/**
 * Funil de conversão (série única → uma cor só, sem legenda).
 * Cada barra mostra o número acima e o nome abaixo; ao passar o mouse
 * aparece o percentual em relação aos leads.
 * Uma tabela oculta descreve os mesmos dados para leitores de tela.
 */
export function FunnelCard({ steps, periodLabel }: { steps: FunnelStep[]; periodLabel: string }) {
  const leads = steps[0]?.value ?? 0;
  const base = leads || 1;
  const max = Math.max(...steps.map((s) => s.value), 1);
  const last = steps.at(-1);

  return (
    <section className="glass-card flex flex-col p-6" aria-labelledby="funnel-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="funnel-title" className="text-lg font-bold text-ink">
            Funil de conversão
          </h2>
          <p className="text-sm text-ink-3">Do primeiro contato até a venda</p>
        </div>
        <span className="rounded-full bg-lav-50 px-3 py-1 text-xs font-semibold text-lav-700 ring-1 ring-lav-100">{periodLabel}</span>
      </div>

      {leads === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-lav-200 p-6 text-center text-sm text-ink-3">
          Nenhum lead neste período ainda. Quando pacientes conversarem com a Bia, o funil aparece aqui.
        </p>
      )}

      {last && leads > 0 && (
        <p className="mt-5 flex items-baseline gap-3">
          <span className="tabular text-5xl font-bold tracking-tight text-ink">{last.value}</span>
          <span className="h-10 w-px bg-line" aria-hidden />
          <span className="tabular text-5xl font-bold tracking-tight text-lav-500">{leads}</span>
          <span className="ml-1 text-sm text-ink-3">{last.value === 1 ? 'venda' : 'vendas'} de {leads} {leads === 1 ? 'lead' : 'leads'}</span>
        </p>
      )}

      {/* Gráfico: barras verticais finas, arredondadas no topo e apoiadas na linha de base */}
      {leads > 0 && (
      <>
      <div className="mt-6 flex h-44 items-end gap-3 border-b border-line pb-px sm:gap-5" aria-hidden>
        {steps.map((step, i) => (
          <div key={step.label} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            <span className="mb-1.5 text-sm font-bold text-ink">{step.value}</span>
            <motion.div
              className="w-full max-w-14 rounded-t-[6px] bg-gradient-to-t from-lav-600 to-lav-500"
              initial={{ height: 0 }}
              animate={{ height: `${(step.value / max) * 78}%` }}
              transition={{ duration: 0.6, delay: 0.15 + i * 0.08, ease: 'easeOut' }}
            />
            {/* Dica ao passar o mouse (fora do hover nem existe, para não alargar a página no celular) */}
            <span className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-night px-3 py-1.5 text-xs text-white shadow-lg group-hover:block">
              {step.label}: <strong>{step.value}</strong> · {Math.round((step.value / base) * 100)}% dos leads
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 sm:gap-5" aria-hidden>
        {steps.map((step) => (
          <span key={step.label} className="flex-1 text-center text-xs font-medium text-ink-2">
            {step.label}
          </span>
        ))}
      </div>

      </>
      )}

      <table className="sr-only">
        <caption>Funil de conversão — {periodLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Etapa</th>
            <th scope="col">Quantidade</th>
            <th scope="col">Percentual dos leads</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <tr key={step.label}>
              <th scope="row">{step.label}</th>
              <td>{step.value}</td>
              <td>{Math.round((step.value / base) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
