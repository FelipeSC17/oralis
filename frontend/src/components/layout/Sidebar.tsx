'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { OralisMark } from '@/components/brand/OralisLogo';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/dates';
import { ConnectionStatus } from './ConnectionStatus';
import { NAV_GROUPS } from './nav-items';

/** Barra lateral escura: só ícones em telas pequenas, com os nomes em telas grandes. */
export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || user.role === 'administrador'),
  })).filter((group) => group.items.length > 0);

  return (
    <aside
      aria-label="Barra lateral"
      className="sidebar-panel sticky top-2 flex h-[calc(100dvh-1rem)] w-14 shrink-0 flex-col rounded-[1.75rem] px-2 py-4 sm:top-4 sm:h-[calc(100dvh-2rem)] sm:w-[4.5rem] sm:px-3 sm:py-5 xl:w-64 xl:px-4"
    >
      <Link href="/" aria-label="Oralis, início" className="mb-7 flex items-center justify-center gap-3 xl:justify-start xl:px-1">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white shadow-[0_0_28px_-4px_rgb(139_92_246/0.9)]">
          <OralisMark className="size-8" />
        </span>
        <span className="hidden min-w-0 xl:block">
          <span className="block truncate text-lg font-extrabold leading-tight tracking-tight text-white">Oralis</span>
          <span className="block text-[11px] font-medium text-lav-200/80">Gestão odontológica</span>
        </span>
      </Link>

      <nav aria-label="Navegação principal" className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden">
        {groups.map((group, index) => (
          <div key={group.title} role="group" aria-label={group.title}>
            <p className="mb-1.5 hidden px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35 xl:block">{group.title}</p>
            {index > 0 && <div className="mx-auto mb-3 h-px w-6 bg-white/10 xl:hidden" aria-hidden />}
            <ul className="flex flex-col gap-1.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      title={label}
                      aria-label={label}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex h-11 items-center justify-center gap-3 rounded-2xl text-sm font-semibold transition xl:justify-start xl:px-3',
                        active ? 'text-night' : 'text-white/60 hover:bg-white/8 hover:text-white',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active"
                          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-lav-200 to-lav-300 shadow-[0_8px_28px_-6px_rgb(168_145_230/0.8)]"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          aria-hidden
                        />
                      )}
                      <Icon className="relative size-[1.15rem] shrink-0" strokeWidth={2.2} aria-hidden />
                      <span className="relative hidden truncate xl:block">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-3 flex flex-col items-center gap-2 border-t border-white/10 pt-3 xl:items-stretch">
        <ConnectionStatus />
        <div className="flex flex-col items-center gap-2 xl:flex-row">
          <span className="hidden size-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/15 sm:grid" aria-hidden>
            {initials(user.name)}
          </span>
          <div className="hidden min-w-0 flex-1 xl:block">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="text-[11px] text-lav-200/80">{user.role === 'administrador' ? 'Administração' : 'Recepção'}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Sair"
            title="Sair"
            className="grid size-9 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}
