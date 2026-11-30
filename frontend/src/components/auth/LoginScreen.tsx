'use client';

import { useId, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck2, Eye, EyeOff, Headset, Loader2, MessageCircleHeart, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import type { StaffRole } from '@/lib/schemas/admin';
import { OralisLogo } from '@/components/brand/OralisLogo';
import { LegalFooter } from '@/components/legal/LegalFooter';

const ROLES: { id: StaffRole; label: string; icon: LucideIcon; hint: string }[] = [
  { id: 'recepcao', label: 'Recepção', icon: Headset, hint: 'Agenda e conversas com os pacientes' },
  { id: 'administrador', label: 'Administração', icon: ShieldCheck, hint: 'Preços, dentistas, IA e WhatsApp' },
];

const HIGHLIGHTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MessageCircleHeart, title: 'A Bia atende no WhatsApp', text: 'Responde, tira dúvidas e passa valores a qualquer hora.' },
  { icon: CalendarCheck2, title: 'Agenda que se preenche', text: 'Consultas marcadas pela conversa aparecem na hora.' },
  { icon: Headset, title: 'A recepção no controle', text: 'Acompanhe tudo e assuma a conversa quando quiser.' },
];

const inputClass =
  'w-full rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-white/35 transition hover:border-white/25 focus:border-lav-300 focus:bg-white/[0.09] focus:outline-none focus:ring-4 focus:ring-lav-400/20';

function DarkField({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-white/85">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/** Entrada do sistema. No primeiro acesso, cria a conta do administrador. */
export function LoginScreen({ needsSetup, onDone }: { needsSetup: boolean; onDone: () => void }) {
  const [role, setRole] = useState<StaffRole>('recepcao');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (needsSetup) await adminApi.setup({ name, email, password });
      else await adminApi.login({ email, password, role });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar');
      setBusy(false);
    }
  }

  const activeRole = ROLES.find((r) => r.id === role)!;

  return (
    <div className="login-aurora relative grid min-h-screen overflow-hidden text-white lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="login-orb login-orb-a" aria-hidden />
      <div className="login-orb login-orb-b" aria-hidden />

      {/* Apresentação */}
      <section className="relative hidden flex-col justify-between p-12 lg:flex xl:p-16">
        <OralisLogo tone="dark" tagline />


        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-lav-200 ring-1 ring-white/15">
            <Sparkles className="size-3.5" aria-hidden />
            Atendimento com inteligência artificial
          </span>
          <h1 className="mt-5 text-5xl font-bold leading-[1.08] tracking-tight xl:text-6xl">
            Cada paciente atendido.{' '}
            <span className="bg-gradient-to-r from-[#a5a1ff] via-[#c4a5fd] to-[#f0abfc] bg-clip-text text-transparent">Cada horário ocupado.</span>
          </h1>
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-white/70">
            {['Organize', 'Atenda', 'Agende', 'Cresça'].map((word, i) => (
              <span key={word} className="flex items-center gap-3">
                {i > 0 && <span className="h-3.5 w-px bg-white/25" aria-hidden />}
                {word}
              </span>
            ))}
          </p>
          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/8 text-lav-200 ring-1 ring-white/12">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-white/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="mb-3 text-xs text-white/40">Acesso restrito à equipe da clínica.</p>
          <LegalFooter tone="dark" />
        </div>
      </section>

      {/* Formulário */}
      <main id="conteudo" className="relative flex flex-col items-center justify-center gap-6 p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="w-full max-w-md rounded-[2rem] border border-white/12 bg-white/[0.07] p-6 shadow-[0_40px_90px_-40px_rgb(0_0_0/0.8)] backdrop-blur-2xl sm:p-8"
        >
          <OralisLogo tone="dark" className="mb-6 lg:hidden" />

          {!needsSetup && (
            <div role="radiogroup" aria-label="Entrar como" className="relative mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-black/25 p-1 ring-1 ring-white/10">
              {ROLES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={role === id}
                  onClick={() => setRole(id)}
                  className={cn('relative flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-sm font-semibold transition', role === id ? 'text-night' : 'text-white/65 hover:text-white')}
                >
                  {role === id && (
                    <motion.span
                      layoutId="login-role"
                      className="absolute inset-0 rounded-xl bg-gradient-to-br from-lav-200 to-lav-300 shadow-[0_8px_24px_-8px_rgb(168_145_230/0.9)]"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden
                    />
                  )}
                  <Icon className="relative size-4" aria-hidden />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          )}

          <h2 className="text-2xl font-bold tracking-tight">{needsSetup ? 'Criar o administrador' : 'Bem-vindo de volta'}</h2>
          <p className="mt-1 text-sm text-white/60">{needsSetup ? 'Primeiro acesso: crie a conta de quem vai gerenciar a clínica.' : activeRole.hint}</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {needsSetup && (
              <DarkField label="Seu nome">
                {(id) => <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />}
              </DarkField>
            )}
            <DarkField label="E-mail">
              {(id) => <input id={id} type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" placeholder="voce@clinica.com.br" />}
            </DarkField>
            <DarkField label="Senha">
              {(id) => (
                <div className="relative">
                  <input
                    id={id}
                    type={showPassword ? 'text' : 'password'}
                    className={`${inputClass} pr-12`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={128}
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                    className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </div>
              )}
            </DarkField>
            {needsSetup && <p className="text-xs text-white/50">Pelo menos 8 caracteres, com letras e números.</p>}

            {error && (
              <p role="alert" className="rounded-2xl bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200 ring-1 ring-rose-400/25">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !email || !password}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#4f46e5] via-[#8b5cf6] to-[#d946ef] py-3.5 text-sm font-bold text-white shadow-[0_16px_40px_-14px_rgb(139_92_246/0.95)] transition hover:-translate-y-px hover:brightness-105 disabled:pointer-events-none disabled:opacity-40"
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {needsSetup ? 'Criar conta e entrar' : 'Entrar'}
            </button>
          </form>
        </motion.div>
        <LegalFooter tone="dark" className="w-full max-w-md text-center lg:hidden [&_nav]:justify-center" />
      </main>
    </div>
  );
}
