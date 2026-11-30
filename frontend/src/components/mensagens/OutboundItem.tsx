'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { BellRing, CalendarClock, CheckCircle2, ChevronDown, UserX, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Outbound, OutboundKind } from '@/lib/schemas/mensagens';
import { chip } from '@/lib/ui';

export const KIND_LOOK: Record<OutboundKind, { label: string; icon: LucideIcon; tone: string }> = {
  confirmacao: { label: 'Confirmação', icon: CheckCircle2, tone: 'bg-good/10 text-good' },
  remarcacao: { label: 'Remarcação', icon: CalendarClock, tone: 'bg-lav-100 text-lav-600' },
  cancelamento: { label: 'Cancelamento', icon: XCircle, tone: 'bg-bad/8 text-bad' },
  lembrete_24h: { label: 'Lembrete 24 h', icon: BellRing, tone: 'bg-blush-100 text-[#9a5a37]' },
  lembrete_12h: { label: 'Lembrete 12 h', icon: BellRing, tone: 'bg-blush-100 text-[#9a5a37]' },
  lembrete_2h: { label: 'Lembrete 2 h', icon: BellRing, tone: 'bg-blush-100 text-[#9a5a37]' },
  falta: { label: 'Aviso de falta', icon: UserX, tone: 'bg-warn/10 text-warn' },
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function StatusChip({ m }: { m: Outbound }) {
  switch (m.status) {
    case 'enviada':
      return <span className={`${chip} bg-good/8 text-good`}>Enviada · {when(m.sentAt ?? m.scheduledFor)}</span>;
    case 'agendada':
    case 'enviando':
      return <span className={`${chip} bg-lav-50 text-lav-700 ring-1 ring-lav-100`}>Agendada · {when(m.scheduledFor)}</span>;
    case 'cancelada':
      return <span className={`${chip} bg-field text-ink-3`}>Cancelada</span>;
    case 'falhou':
      return <span className={`${chip} bg-bad/8 text-bad`}>Falhou</span>;
  }
}

/** Uma mensagem automática: tipo, paciente, situação e o texto (expansível). */
export function OutboundItem({ message: m, compact = false }: { message: Outbound; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const look = KIND_LOOK[m.kind];
  const Icon = look.icon;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('rounded-2xl bg-surface ring-1 ring-line', compact ? 'p-3' : 'p-4', m.status === 'cancelada' && 'opacity-70')}
    >
      <div className="flex gap-3">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', look.tone)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm font-bold text-ink">{m.patient.name}</p>
            <span className="text-xs font-medium text-ink-3">{look.label}</span>
          </div>
          {m.appointment && (
            <p className="truncate text-xs text-ink-2">
              {m.appointment.procedure} · {m.appointment.date.split('-').reverse().slice(0, 2).join('/')} às {m.appointment.start}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusChip m={m} />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-lav-700 hover:underline"
            >
              {open ? 'Ocultar texto' : 'Ver texto'}
              <ChevronDown className={cn('size-3.5 transition', open && 'rotate-180')} aria-hidden />
            </button>
          </div>
          {open && (
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-field p-3 text-xs leading-relaxed text-ink-2">{m.content}</p>
          )}
          {m.error && m.status !== 'enviada' && <p className="mt-1.5 text-xs text-ink-3">{m.error}</p>}
        </div>
      </div>
    </motion.li>
  );
}
