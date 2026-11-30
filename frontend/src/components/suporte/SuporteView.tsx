'use client';

import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Bug,
  CheckCircle2,
  Copy,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Plus,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/dates';
import {
  buildTicketMessage,
  describeBrowser,
  SUPPORT_WHATSAPP_LABEL,
  TICKET_AREAS,
  TICKET_TYPES,
  TICKET_URGENCIES,
  whatsappLink,
  type TicketType,
  type TicketUrgency,
} from '@/lib/support';
import { supportApi, type Ticket } from '@/lib/support-api';
import { alertError, button, chip, field, label } from '@/lib/ui';

const TYPE_ICON: Record<TicketType, LucideIcon> = { erro: Bug, duvida: HelpCircle, sugestao: Lightbulb, outro: MessagesSquare };

/** Botão verde do WhatsApp (link: o navegador abre o WhatsApp Web ou o aplicativo). */
function WhatsappButton({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full bg-[#1f9d55] px-5 py-3 text-sm font-bold text-white shadow-[0_12px_28px_-12px_rgb(31_157_85/0.9)] transition hover:-translate-y-px hover:bg-[#1a8a4a]',
        className,
      )}
    >
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  );
}

/** Abrir chamado (OS) de suporte e enviar pelo WhatsApp do suporte do Oralis. */
export function SuporteView() {
  const { user } = useAuth();
  const ids = { area: useId(), descricao: useId(), contato: useId() };
  const [tipo, setTipo] = useState<TicketType>('erro');
  const [urgencia, setUrgencia] = useState<TicketUrgency>('media');
  const [area, setArea] = useState('');
  const [descricao, setDescricao] = useState('');
  const [contato, setContato] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ ticket: Ticket; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<{ clinica: string; chamados: Ticket[] } | null>(null);

  const loadHistory = useCallback(() => {
    supportApi.list().then(setHistory).catch(() => setHistory({ clinica: '', chamados: [] }));
  }, []);
  useEffect(loadHistory, [loadHistory]);

  const clinica = history?.clinica || 'Clínica';
  const navegador = typeof navigator === 'undefined' ? undefined : describeBrowser(navigator.userAgent);
  const quickMessage = `Olá! Sou ${user.name}, da clínica ${clinica}, e preciso de ajuda com o Oralis.`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ticket = await supportApi.create({ tipo, area, urgencia, descricao, contato: contato || undefined, navegador });
      setCreated({ ticket, message: buildTicketMessage({ ...ticket, clinica, navegador }) });
      setDescricao('');
      setContato('');
      loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir o chamado');
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      {/* Formulário ou confirmação */}
      <section aria-label="Abrir chamado" className="glass-card p-5 sm:p-7">
        {created ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-xl py-4 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-good/10 text-good">
              <CheckCircle2 className="size-8" aria-hidden />
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink">Chamado {created.ticket.codigo} aberto</h2>
            <p className="mt-2 text-sm text-ink-2">
              Falta só um passo: envie pelo WhatsApp para o suporte receber. A mensagem já vai escrita com tudo o que você informou.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <WhatsappButton href={whatsappLink(created.message)} className="w-full sm:w-auto">
                Enviar pelo WhatsApp
              </WhatsappButton>
              <button type="button" onClick={() => copy(created.message)} className={cn(button.lavender, 'w-full sm:w-auto')}>
                <Copy className="size-4" aria-hidden />
                {copied ? 'Mensagem copiada!' : 'Copiar mensagem'}
              </button>
            </div>
            <details className="mt-6 rounded-2xl bg-surface p-4 text-left ring-1 ring-line">
              <summary className="cursor-pointer text-sm font-semibold text-ink">Ver a mensagem que será enviada</summary>
              <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-xs text-ink-2">{created.message}</pre>
            </details>
            <button type="button" onClick={() => setCreated(null)} className={cn(button.ghost, 'mt-4')}>
              <Plus className="size-4" aria-hidden />
              Abrir outro chamado
            </button>
          </motion.div>
        ) : (
          <form onSubmit={submit} className="space-y-6" noValidate>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-ink">Abrir um chamado</h2>
              <p className="mt-1 text-sm text-ink-2">
                Conte o que aconteceu. O Oralis monta a ordem de serviço (OS) e envia para o suporte pelo WhatsApp.
              </p>
            </div>

            <fieldset>
              <legend className={label}>O que você precisa?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {TICKET_TYPES.map((t) => {
                  const Icon = TYPE_ICON[t.id];
                  const active = tipo === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTipo(t.id)}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl p-3.5 text-left ring-1 transition',
                        active ? 'bg-lav-100 ring-2 ring-lav-400' : 'bg-surface ring-line hover:ring-lav-200',
                      )}
                    >
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', active ? 'bg-lav-500 text-white' : 'bg-lav-50 text-lav-600')}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-ink">{t.label}</span>
                        <span className="block text-xs text-ink-3">{t.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={ids.area} className={label}>
                  Em qual tela?
                </label>
                <select id={ids.area} className={field} value={area} onChange={(e) => setArea(e.target.value)}>
                  <option value="">Escolha a tela</option>
                  {TICKET_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset>
                <legend className={label}>Quanto isso atrapalha?</legend>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-2xl bg-field p-1 ring-1 ring-line">
                  {TICKET_URGENCIES.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      aria-pressed={urgencia === u.id}
                      aria-label={`${u.label}: ${u.hint}`}
                      title={u.hint}
                      onClick={() => setUrgencia(u.id)}
                      className={cn(
                        'rounded-xl px-2 py-2 text-xs font-semibold transition',
                        urgencia === u.id ? (u.id === 'alta' ? 'bg-bad text-white' : 'bg-night text-white') : 'text-ink-2 hover:text-ink',
                      )}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={ids.descricao} className={label}>
                O que aconteceu?
              </label>
              <textarea
                id={ids.descricao}
                rows={5}
                maxLength={1500}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: Cliquei em Novo agendamento, escolhi o dentista e o horário, e apareceu uma mensagem de erro."
                className={`${field} resize-y`}
              />
              <p className="flex items-start gap-1.5 text-xs text-ink-3">
                <ShieldAlert className="mt-px size-3.5 shrink-0 text-warn" aria-hidden />
                Não escreva dados de pacientes (nome completo, telefone ou informações de saúde).
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={ids.contato} className={label}>
                Como retornar para você? <span className="font-normal text-ink-3">(opcional)</span>
              </label>
              <input
                id={ids.contato}
                maxLength={120}
                value={contato}
                onChange={(e) => setContato(e.target.value)}
                placeholder="Ex.: WhatsApp da recepção, à tarde"
                className={field}
              />
            </div>

            {error && (
              <p role="alert" className={alertError}>
                {error}
              </p>
            )}

            <button type="submit" disabled={busy || !area || descricao.trim().length < 10} className={cn(button.dark, 'w-full py-3 sm:w-auto')}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Abrir chamado
            </button>
          </form>
        )}
      </section>

      {/* Contato direto e histórico */}
      <aside className="space-y-6" aria-label="Contato e chamados recentes">
        <section className="card-dark relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-[#1f9d55]/30 blur-3xl" aria-hidden />
          <p className="relative text-xs font-semibold uppercase tracking-[0.12em] text-lav-200/80">Suporte Oralis</p>
          <h2 className="relative mt-1 text-lg font-bold">Falar agora no WhatsApp</h2>
          <p className="relative mt-1 text-sm text-white/70">Para uma conversa rápida, sem abrir chamado.</p>
          <p className="relative mt-3 text-lg font-semibold tabular">{SUPPORT_WHATSAPP_LABEL}</p>
          <WhatsappButton href={whatsappLink(quickMessage)} className="relative mt-4 w-full">
            Chamar no WhatsApp
          </WhatsappButton>
        </section>

        <section className="glass-card p-5">
          <h2 className="font-bold text-ink">Chamados recentes</h2>
          <ul className="mt-3 space-y-2">
            {!history ? (
              <>
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </>
            ) : history.chamados.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-lav-200 bg-surface/60 p-4 text-center text-sm text-ink-3">
                Nenhum chamado aberto ainda. Quando precisar, é só usar o formulário ao lado.
              </li>
            ) : (
              history.chamados.map((t) => (
                <li key={t.id} className="rounded-2xl bg-surface p-3.5 ring-1 ring-line">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-ink">{t.codigo}</span>
                    <span className={cn(chip, t.status === 'resolvido' ? 'bg-good/10 text-good' : 'bg-lav-100 text-lav-700')}>
                      {t.status === 'resolvido' ? 'Resolvido' : 'Aberto'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-2">
                    {TICKET_TYPES.find((x) => x.id === t.tipo)?.label ?? t.tipo} · {t.area}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-3">
                      {t.userName} · {timeAgo(t.createdAt)}
                    </span>
                    <a
                      href={whatsappLink(buildTicketMessage({ ...t, clinica }))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#1a8a4a] hover:underline"
                    >
                      Reenviar
                    </a>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </aside>
    </div>
  );
}
