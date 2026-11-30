import { useId } from 'react';
import { cn } from '@/lib/cn';

/** Símbolo do Oralis: dente com órbita e brilho, em degradê índigo → violeta → magenta. */
export function OralisMark({ className }: { className?: string }) {
  const id = useId();
  const gradient = `oralis-${id}`;
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="55%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#d946ef" />
        </linearGradient>
      </defs>
      <path
        d="M38 24C24 24 16 36 18 51c2 13 8 21 12 35 3 12 6 20 12 20 7 0 8-12 11-22 2-7 4-10 7-10s5 3 7 10c3 10 4 22 11 22 6 0 9-8 12-20 4-14 10-22 12-35 2-15-6-27-20-27-10 0-16 6-22 6s-12-6-22-6Z"
        fill="#ffffff"
        fillOpacity="0.14"
        stroke={`url(#${gradient})`}
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <ellipse cx="60" cy="60" rx="56" ry="13" transform="rotate(-18 60 60)" fill="none" stroke={`url(#${gradient})`} strokeWidth="6" strokeLinecap="round" />
      <path d="M103 6c1.5 7 3.5 9 10 10.5-6.5 1.5-8.5 3.5-10 10.5-1.5-7-3.5-9-10-10.5 6.5-1.5 8.5-3.5 10-10.5Z" fill={`url(#${gradient})`} />
    </svg>
  );
}

/** Símbolo + nome. `tone="dark"` para fundos escuros (barra lateral, login). */
export function OralisLogo({ tone = 'light', tagline = false, className }: { tone?: 'light' | 'dark'; tagline?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      {tone === 'dark' ? (
        // Sobre fundo escuro o degradê some: o símbolo vai num quadro branco, como um ícone de app.
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white shadow-[0_0_32px_-6px_rgb(139_92_246/0.9)]">
          <OralisMark className="size-9" />
        </span>
      ) : (
        <OralisMark className="size-11 shrink-0" />
      )}
      <span className="min-w-0">
        <span className={cn('block text-2xl font-extrabold leading-none tracking-tight', tone === 'dark' ? 'text-white' : 'text-[#1a1640]')}>
          Oralis
        </span>
        {tagline && (
          <span className={cn('mt-1 block text-[11px] font-medium tracking-[0.12em]', tone === 'dark' ? 'text-lav-200/80' : 'text-ink-2')}>
            Gestão Odontológica Inteligente
          </span>
        )}
      </span>
    </span>
  );
}
