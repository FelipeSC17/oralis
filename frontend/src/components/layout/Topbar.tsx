'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CalendarPlus, LifeBuoy } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { cn } from '@/lib/cn';
import { button } from '@/lib/ui';

function greeting(hour: number) {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Topo de todas as telas: saudação, data e os atalhos mais usados. */
export function Topbar() {
  const { user } = useAuth();
  const pathname = usePathname();
  // A data só é calculada no navegador (evita diferença entre servidor e tela).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const firstName = user.name.split(/\s+/)[0];
  const longDate = now?.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  // "terça-feira, 3 de novembro" → "Terça-feira, 3 de novembro"
  const today = longDate && longDate.charAt(0).toUpperCase() + longDate.slice(1);

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">
          {now ? `${greeting(now.getHours())}, ${firstName}` : `Olá, ${firstName}`} <span aria-hidden>👋</span>
        </p>
        <p className="text-xs text-ink-3">{today ?? ' '}</p>
      </div>
      <nav aria-label="Atalhos" className="flex items-center gap-2">
        {pathname !== '/agenda' && (
          <Link href="/agenda?novo=1" aria-label="Novo agendamento" className={cn(button.dark, 'px-4 py-2')}>
            <CalendarPlus className="size-4" aria-hidden />
            <span className="hidden sm:inline">Novo agendamento</span>
          </Link>
        )}
        <Link
          href="/suporte"
          aria-label="Suporte"
          aria-current={pathname === '/suporte' ? 'page' : undefined}
          className={cn(button.lavender, 'px-4 py-2', pathname === '/suporte' && 'ring-2 ring-lav-400')}
        >
          <LifeBuoy className="size-4" aria-hidden />
          <span className="hidden sm:inline">Suporte</span>
        </Link>
      </nav>
    </header>
  );
}
