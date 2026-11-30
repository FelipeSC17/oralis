/** Classes compartilhadas de botões e campos, para todas as telas ficarem iguais. */

export const button = {
  /** Botão principal: pílula ameixa com leve brilho interno. */
  dark: 'inline-flex items-center justify-center gap-2 rounded-full bg-night px-5 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_8px_20px_-10px_rgb(30_26_43/0.7)] transition hover:-translate-y-px hover:bg-night-2 active:translate-y-0 disabled:pointer-events-none disabled:opacity-40',
  /** Botão secundário lilás. */
  lavender:
    'inline-flex items-center justify-center gap-2 rounded-full bg-lav-100 px-5 py-2.5 text-sm font-semibold text-lav-700 ring-1 ring-lav-200 transition hover:bg-lav-200 disabled:pointer-events-none disabled:opacity-40',
  /** Botão discreto. */
  ghost:
    'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-ink-2 transition hover:bg-field hover:text-ink disabled:pointer-events-none disabled:opacity-40',
  /** Ação destrutiva. */
  danger:
    'inline-flex items-center justify-center gap-2 rounded-full bg-bad px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-40',
  /** Botão redondo só com ícone (setas, fechar...). */
  icon: 'grid size-9 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-sm ring-1 ring-line transition hover:bg-lav-50 hover:ring-lav-200 disabled:pointer-events-none disabled:opacity-40',
} as const;

export const field =
  'w-full rounded-2xl border border-line bg-field px-4 py-2.5 text-sm text-ink placeholder:text-ink-3/70 transition hover:border-lav-200 focus:border-lav-400 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-lav-100 disabled:opacity-50';

export const label = 'block text-sm font-semibold text-ink';

export const alertError = 'rounded-2xl bg-bad/8 px-4 py-3 text-sm font-medium text-bad ring-1 ring-bad/15';

/** Rótulo pequeno em pílula (ex.: "Dados de exemplo"). */
export const chip = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold';
