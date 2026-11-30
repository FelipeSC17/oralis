'use client';

import { CalendarCheck, DollarSign, MessageSquare, Users, type LucideIcon } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/Skeleton';
import type { Dashboard } from '@/lib/schemas/dashboard';
import type { Stat } from '@/lib/schemas/stats';

/** Ícone e tom de cada indicador. O destaque (ameixa) fica só no resultado final: vendas. */
const APPEARANCE: Record<string, { icon: LucideIcon; tone: string }> = {
  leads: { icon: Users, tone: 'bg-lav-100 text-lav-600' },
  resposta: { icon: MessageSquare, tone: 'bg-lav-100 text-lav-600' },
  agendaram: { icon: CalendarCheck, tone: 'bg-blush-100 text-[#9a5a37]' },
  vendas: { icon: DollarSign, tone: 'bg-gradient-to-br from-night-2 to-night text-white' },
};

const pct = (value: number) => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Converte os números do servidor nos 4 cartões do dashboard. */
export function toStats({ stats }: Dashboard): Stat[] {
  return [
    {
      id: 'leads',
      title: 'Leads entrados',
      value: String(stats.leads.value),
      change: stats.leads.change,
      changeUnit: 'percent',
      hint: stats.leads.change == null ? 'sem dados do período anterior' : 'vs. período anterior',
    },
    {
      id: 'resposta',
      title: 'Taxa de resposta',
      value: pct(stats.responseRate.value),
      change: stats.responseRate.change,
      changeUnit: 'points',
      hint: `${stats.responseRate.responded} de ${stats.leads.value} leads`,
    },
    {
      id: 'agendaram',
      title: 'Agendaram consulta',
      value: String(stats.scheduled.value),
      change: stats.scheduled.change,
      changeUnit: 'percent',
      hint: `${pct(stats.scheduled.rate)} dos leads`,
    },
    {
      id: 'vendas',
      title: 'Vendas realizadas',
      value: String(stats.sales.value),
      change: stats.sales.change,
      changeUnit: 'percent',
      hint: stats.sales.revenueCents > 0 ? `${brl(stats.sales.revenueCents)} em tratamentos` : `${pct(stats.sales.rate)} de conversão`,
    },
  ];
}

export function StatsGrid({ stats }: { stats: Stat[] | null }) {
  return (
    <section aria-label="Indicadores principais" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={!stats}>
      {!stats
        ? Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)
        : stats.map((stat, index) => {
            const look = APPEARANCE[stat.id] ?? { icon: Users, tone: 'bg-field text-ink-2' };
            return (
              <StatCard
                key={stat.id}
                index={index}
                title={stat.title}
                value={stat.value}
                change={stat.change}
                changeUnit={stat.changeUnit}
                hint={stat.hint}
                icon={look.icon}
                gradient={look.tone}
              />
            );
          })}
    </section>
  );
}
