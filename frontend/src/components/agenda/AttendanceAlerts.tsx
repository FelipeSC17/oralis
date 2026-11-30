'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, CalendarCheck2, Loader2, UserCheck, UserX, X } from 'lucide-react';
import { useWeek } from '@/hooks/useAgenda';
import { useRealtimeEvent } from '@/hooks/useRealtime';
import { agendaApi } from '@/lib/agenda-api';
import { RealtimeEvent } from '@/lib/realtime';
import type { Appointment } from '@/lib/schemas/agenda';
import { button } from '@/lib/ui';

/**
 * Avisos para a recepção, em qualquer tela do painel:
 *  - 5 min antes da consulta: "o paciente chega daqui a pouco, marque a presença quando ele chegar";
 *  - 5 min depois do horário, se ainda ninguém marcou: "ele chegou?" com os botões Compareceu e Faltou.
 * Marcar a presença também evita que a Bia mande ao paciente a mensagem de falta.
 */

const MINUTE = 60_000;
const BEFORE_MS = 5 * MINUTE;
const AFTER_MS = 5 * MINUTE;
/** Depois do fim da consulta + este tempo, o aviso "ele chegou?" some sozinho. */
const STALE_AFTER_END_MS = 60 * MINUTE;
const SNOOZE_MS = 10 * MINUTE;
const TICK_MS = 15_000;
const STORAGE_KEY = 'oralis:avisos-presenca';

type Phase = 'antes' | 'depois';
interface Alert {
  key: string;
  phase: Phase;
  appointment: Appointment;
}

/** Avisos dispensados: chave → até quando (ms). Guardado no navegador para não voltar ao recarregar. */
function readDismissed(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const now = Date.now();
    // Remove o que já venceu há mais de um dia.
    return Object.fromEntries(Object.entries(parsed).filter(([, until]) => until > now - 24 * 60 * MINUTE));
  } catch {
    return {};
  }
}

function writeDismissed(value: Record<string, number>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Navegador sem armazenamento: o aviso só pode voltar ao recarregar.
  }
}

/** "Plim" curto para chamar a atenção (o navegador pode bloquear antes do primeiro clique na página). */
function chime() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
    setTimeout(() => void ctx.close(), 1200);
  } catch {
    // Sem som: o aviso aparece do mesmo jeito.
  }
}

const isOpen = (a: Appointment) => a.status === 'agendado' || a.status === 'confirmado';

export function AttendanceAlerts() {
  const week = useWeek(null);
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const announced = useRef(new Set<string>());

  useEffect(() => setDismissed(readDismissed()), []);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  // A agenda muda (Bia marcou, recepção confirmou...) → recarrega. E, por garantia, a cada 5 min.
  useRealtimeEvent(RealtimeEvent.AgendaUpdated, week.reload, week.reload);
  useEffect(() => {
    const timer = setInterval(week.reload, 5 * MINUTE);
    return () => clearInterval(timer);
  }, [week.reload]);

  const alerts = useMemo<Alert[]>(() => {
    const today = week.data?.today;
    if (!today) return [];
    const list: Alert[] = [];
    for (const appointment of week.data!.appointments) {
      if (appointment.date !== today || !isOpen(appointment)) continue;
      const start = new Date(appointment.startsAt).getTime();
      const end = new Date(appointment.endsAt).getTime();
      let phase: Phase | null = null;
      if (now >= start - BEFORE_MS && now < start) phase = 'antes';
      else if (now >= start + AFTER_MS && now < end + STALE_AFTER_END_MS) phase = 'depois';
      if (!phase) continue;
      const key = `${appointment.id}:${phase}`;
      if ((dismissed[key] ?? 0) > now) continue;
      list.push({ key, phase, appointment });
    }
    return list.sort((a, b) => a.appointment.startsAt.localeCompare(b.appointment.startsAt));
  }, [week.data, now, dismissed]);

  // Toca o "plim" uma vez para cada aviso novo.
  useEffect(() => {
    const fresh = alerts.filter((a) => !announced.current.has(a.key));
    if (fresh.length === 0) return;
    fresh.forEach((a) => announced.current.add(a.key));
    chime();
  }, [alerts]);

  const dismiss = useCallback((key: string, forMs = Number.MAX_SAFE_INTEGER) => {
    setDismissed((prev) => {
      const next = { ...prev, [key]: forMs === Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : Date.now() + forMs };
      writeDismissed(next);
      return next;
    });
  }, []);

  async function mark(alert: Alert, attended: boolean) {
    setBusy(alert.key);
    setError(null);
    try {
      await agendaApi.attendance(alert.appointment.id, attended);
      dismiss(alert.key);
      week.reload();
    } catch (err) {
      setError({ key: alert.key, message: err instanceof Error ? err.message : 'Não foi possível marcar agora' });
    } finally {
      setBusy(null);
    }
  }

  const visible = alerts.slice(0, 3);

  return (
    <div aria-live="assertive" className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-end gap-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]">
      <AnimatePresence initial={false}>
        {visible.map((alert) => {
          const { appointment: a } = alert;
          const firstName = a.patient.name.split(/\s+/)[0];
          const before = alert.phase === 'antes';
          return (
            <motion.div
              key={alert.key}
              role="alertdialog"
              aria-labelledby={`${alert.key}-titulo`}
              aria-describedby={`${alert.key}-texto`}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="glass-card pointer-events-auto w-full p-4 shadow-2xl ring-2 ring-lav-300"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${before ? 'bg-lav-500 text-white' : 'bg-warn/15 text-warn'}`}
                >
                  {before ? <BellRing className="size-5" aria-hidden /> : <CalendarCheck2 className="size-5" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p id={`${alert.key}-titulo`} className="font-bold text-ink">
                    {before ? `${firstName} chega em 5 minutos` : `${firstName} chegou?`}
                  </p>
                  <p id={`${alert.key}-texto`} className="mt-0.5 text-sm text-ink-2">
                    {before
                      ? `${a.patient.name} · ${a.procedure.name} às ${a.start} com ${a.dentist.name}. Quando chegar, marque a presença.`
                      : `A consulta de ${a.procedure.name} era às ${a.start}, com ${a.dentist.name}. Marque a presença do paciente.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(alert.key, before ? Number.MAX_SAFE_INTEGER : SNOOZE_MS)}
                  aria-label="Fechar aviso"
                  className="rounded-full p-1 text-ink-3 transition hover:bg-ink/5 hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>

              {error?.key === alert.key && <p className="mt-2 text-xs font-medium text-bad">{error.message}</p>}

              <div className="mt-3 flex flex-wrap gap-2">
                {before ? (
                  <>
                    <Link href="/agenda" onClick={() => dismiss(alert.key)} className={`${button.dark} px-4 py-2`}>
                      Abrir agenda
                    </Link>
                    <button type="button" onClick={() => dismiss(alert.key)} className={`${button.ghost} px-4 py-2`}>
                      Ok, entendi
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => mark(alert, true)}
                      disabled={busy === alert.key}
                      className="inline-flex items-center gap-1.5 rounded-full bg-good px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    >
                      {busy === alert.key ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserCheck className="size-4" aria-hidden />}
                      Compareceu
                    </button>
                    <button
                      type="button"
                      onClick={() => mark(alert, false)}
                      disabled={busy === alert.key}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-bad ring-1 ring-bad/25 transition hover:bg-bad/8 disabled:opacity-60"
                    >
                      <UserX className="size-4" aria-hidden />
                      Faltou
                    </button>
                    <button type="button" onClick={() => dismiss(alert.key, SNOOZE_MS)} className="px-2 py-2 text-sm font-semibold text-ink-3 hover:text-ink">
                      Lembrar em 10 min
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
