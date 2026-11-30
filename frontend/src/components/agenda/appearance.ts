import type { AppointmentStatus } from '@/lib/schemas/agenda';

/** Classes estáticas (o Tailwind precisa enxergá-las escritas por extenso). */
export const DENTIST_DOT: Record<string, string> = {
  sky: 'bg-sky-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  violet: 'bg-violet-400',
  rose: 'bg-rose-400',
};

export const dentistDot = (color: string) => DENTIST_DOT[color] ?? 'bg-slate-400';

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  faltou: 'Faltou',
};

export const SOURCE_LABEL = { bia: 'Marcado pela Bia (IA)', recepcao: 'Marcado pela recepção' } as const;
