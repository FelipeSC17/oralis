import Link from 'next/link';
import { cn } from '@/lib/cn';

const LINKS = [
  { href: '/privacidade', label: 'Política de Privacidade' },
  { href: '/termos', label: 'Termos de Uso' },
  { href: '/privacidade#direitos', label: 'Seus direitos (LGPD)' },
  { href: '/privacidade#cookies', label: 'Cookies' },
];

/** Rodapé com os documentos legais (painel, tela de login e páginas públicas). */
export function LegalFooter({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  const dark = tone === 'dark';
  return (
    <footer className={cn('text-xs', dark ? 'text-white/45' : 'text-ink-3', className)}>
      <nav aria-label="Documentos legais" className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={cn('transition hover:underline', dark ? 'hover:text-white' : 'hover:text-ink')}>
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="mt-1.5">
        © {new Date().getFullYear()} Oralis · Gestão Odontológica Inteligente. Dados tratados conforme a Lei nº 13.709/2018 (LGPD).
      </p>
    </footer>
  );
}
