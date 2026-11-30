'use client';

import { motion } from 'framer-motion';
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface StatCardProps {
  title: string;
  value: string | number;
  /** Variação: positivo = crescimento, negativo = queda; null/ausente = sem comparação. */
  change?: number | null;
  /** "percent" (padrão) = variação relativa; "points" = pontos percentuais (para taxas). */
  changeUnit?: 'percent' | 'points';
  icon: LucideIcon;
  /** Classes de fundo/cor do ícone, ex.: "bg-lav-100 text-lav-700". */
  gradient?: string;
  hint?: string;
  /** Posição na grade, usada para escalonar a animação de entrada. */
  index?: number;
}

const percent = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

const points = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

function ChangeIndicator({ change, unit }: { change: number; unit: 'percent' | 'points' }) {
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : Minus;
  const amount = Math.abs(change).toLocaleString('pt-BR');
  const label =
    direction === 'flat'
      ? 'sem variação em relação ao período anterior'
      : `${direction === 'up' ? 'aumento' : 'queda'} de ${amount}${unit === 'points' ? ' pontos percentuais' : '%'} em relação ao período anterior`;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        direction === 'up' && 'bg-good/8 text-good',
        direction === 'down' && 'bg-bad/8 text-bad',
        direction === 'flat' && 'bg-field text-ink-2',
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span aria-hidden>{unit === 'points' ? `${points.format(change)} p.p.` : percent.format(change / 100)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Cartão de indicador (ex.: "Leads entrados: 100"), no estilo dos cartões da referência. */
export function StatCard({
  title,
  value,
  change,
  changeUnit = 'percent',
  icon: Icon,
  gradient = 'bg-lav-100 text-lav-600',
  hint,
  index = 0,
}: StatCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.07, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
      className="glass-card flex flex-col p-6"
      aria-label={title}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-ink-2">{title}</p>
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-2xl', gradient)}>
          <Icon className="size-4" strokeWidth={2.3} aria-hidden />
        </span>
      </div>
      <p className="tabular mt-3 text-4xl font-bold tracking-tight text-ink">{value}</p>
      {(change != null || hint) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {change != null && <ChangeIndicator change={change} unit={changeUnit} />}
          {hint && <span className="text-xs text-ink-3">{hint}</span>}
        </div>
      )}
    </motion.article>
  );
}
