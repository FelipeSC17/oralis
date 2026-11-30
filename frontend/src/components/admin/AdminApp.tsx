'use client';

import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  History,
  Lock,
  QrCode,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  UserCog,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { cn } from '@/lib/cn';
import { AccountSection } from './AccountSection';
import { AiSection } from './AiSection';
import { AuditSection } from './AuditSection';
import { ClinicSection } from './ClinicSection';
import { DentistsSection } from './DentistsSection';
import { HoursSection } from './HoursSection';
import { InsurancesSection } from './InsurancesSection';
import { LgpdSection } from './LgpdSection';
import { ProceduresSection } from './ProceduresSection';
import { AdminContext } from './shared';
import { TeamSection } from './TeamSection';
import { WhatsappSection } from './WhatsappSection';

type TabId = 'clinica' | 'procedimentos' | 'dentistas' | 'horarios' | 'convenios' | 'equipe' | 'whatsapp' | 'ia' | 'lgpd' | 'auditoria' | 'conta';

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'clinica', label: 'Clínica', icon: Building2 },
  { id: 'procedimentos', label: 'Procedimentos e preços', icon: Stethoscope },
  { id: 'dentistas', label: 'Dentistas', icon: UsersRound },
  { id: 'horarios', label: 'Horário de funcionamento', icon: CalendarClock },
  { id: 'convenios', label: 'Convênios', icon: ShieldPlus },
  { id: 'equipe', label: 'Equipe', icon: UserCog },
  { id: 'whatsapp', label: 'WhatsApp da clínica', icon: QrCode },
  { id: 'ia', label: 'Inteligência artificial', icon: Sparkles },
  { id: 'lgpd', label: 'Pacientes (LGPD)', icon: Lock },
  { id: 'auditoria', label: 'Registro de atividades', icon: History },
  { id: 'conta', label: 'Minha conta', icon: UserRound },
];

export function AdminApp() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabId>('clinica');
  const [toast, setToast] = useState<string | null>(null);

  // Atalho "/admin?aba=whatsapp" (ex.: aviso de WhatsApp desconectado).
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('aba');
    if (wanted && TABS.some((t) => t.id === wanted)) setTab(wanted as TabId);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const onUnauthorized = useCallback(() => window.location.reload(), []);

  // Setas do teclado navegam entre as abas (padrão de acessibilidade para tabs).
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = TABS[(index + delta + TABS.length) % TABS.length]!;
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  if (user.role !== 'administrador') {
    return (
      <div role="alert" className="glass-card mx-auto mt-6 max-w-md p-8 text-center">
        <p className="font-bold text-ink">Área restrita ao administrador</p>
        <p className="mt-1 text-sm text-ink-2">Preços, dentistas, inteligência artificial e WhatsApp ficam com a administração da clínica.</p>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ notify: setToast, onUnauthorized }}>
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Menu de seções */}
        <nav aria-label="Seções da administração" className="glass-card h-fit p-3">
          <div role="tablist" aria-orientation="vertical" className="flex gap-1 overflow-x-auto lg:flex-col">
            {TABS.map(({ id, label, icon: Icon }, index) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  id={`tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="admin-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(id)}
                  onKeyDown={(e) => onTabKey(e, index)}
                  className={cn(
                    'flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition',
                    active ? 'bg-gradient-to-r from-lav-100 to-lav-50 text-lav-700 ring-1 ring-lav-200' : 'text-ink-2 hover:bg-field hover:text-ink',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Conteúdo da seção */}
        <div id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="glass-card min-w-0 p-5 sm:p-7">
          <ErrorBoundary key={tab} name={TABS.find((t) => t.id === tab)?.label}>
            {tab === 'clinica' && <ClinicSection />}
            {tab === 'procedimentos' && <ProceduresSection />}
            {tab === 'dentistas' && <DentistsSection />}
            {tab === 'horarios' && <HoursSection />}
            {tab === 'convenios' && <InsurancesSection />}
            {tab === 'equipe' && <TeamSection />}
            {tab === 'whatsapp' && <WhatsappSection />}
            {tab === 'ia' && <AiSection />}
            {tab === 'lgpd' && <LgpdSection />}
            {tab === 'auditoria' && <AuditSection />}
            {tab === 'conta' && <AccountSection user={user} />}
          </ErrorBoundary>
        </div>
      </div>

      {/* Aviso de confirmação */}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 right-6 z-50">
        <AnimatePresence>
          {toast && (
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="card-dark flex max-w-sm items-center gap-2 px-5 py-3 text-sm font-medium"
            >
              <CheckCircle2 className="size-4 shrink-0 text-lav-300" aria-hidden />
              {toast}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </AdminContext.Provider>
  );
}
