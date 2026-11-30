'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, Headset, Loader2, RotateCcw, SendHorizontal, Sparkles, TriangleAlert, XCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { useConversation } from '@/hooks/useConversation';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/dates';
import { alertError, button, field } from '@/lib/ui';
import type { ChatMessage, Conversation } from '@/lib/schemas/chat';

const MAX_LENGTH = 1000;

export const STATUS_LABEL: Record<Conversation['status'], string> = {
  bia: 'Com a Bia',
  humano: 'Com a recepção',
  encerrada: 'Encerrada',
};

const AUTHOR: Record<ChatMessage['role'], string> = {
  paciente: 'Paciente',
  bia: 'Bia',
  atendente: 'Recepção',
  sistema: 'Sistema',
  automatica: 'Mensagem automática',
};

/** Aqui o lado se inverte em relação ao chat do paciente: a clínica fica à direita. */
function PanelBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'sistema') {
    return <p className="mx-auto my-2 w-fit max-w-sm rounded-full bg-surface/80 px-3 py-1 text-center text-xs text-ink-3 ring-1 ring-line">{message.content}</p>;
  }
  const patient = message.role === 'paciente';
  return (
    <div className={cn('flex', patient ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[85%] rounded-3xl px-4 py-2.5 text-sm sm:max-w-[70%]',
          patient && 'rounded-bl-lg bg-surface text-ink shadow-sm ring-1 ring-line',
          message.role === 'bia' && 'rounded-br-lg bg-lav-100 text-ink ring-1 ring-lav-200',
          message.role === 'atendente' && 'rounded-br-lg bg-gradient-to-br from-night-2 to-night text-white shadow-[0_8px_20px_-12px_rgb(30_26_43/0.8)]',
          message.role === 'automatica' && 'rounded-br-lg bg-gradient-to-br from-blush-50 to-lav-50 text-ink ring-1 ring-blush-300/60',
        )}
      >
        <p className={cn('mb-0.5 text-[10px] font-semibold', message.role === 'atendente' ? 'text-white/70' : 'text-ink-3')}>{AUTHOR[message.role]}</p>
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        <p className={cn('mt-1 text-right text-[10px]', message.role === 'atendente' ? 'text-white/60' : 'text-ink-3')}>{message.time}</p>
      </div>
    </div>
  );
}

interface Props {
  conversationId: string;
  onBack: () => void;
}

export function ConversationPanel({ conversationId, onBack }: Props) {
  const { conversation, messages, typing, error, reply, changeStatus, reload } = useConversation(conversationId);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const status = conversation?.status;
  const canReply = status === 'humano';

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, typing]);

  useEffect(() => {
    if (canReply) inputRef.current?.focus();
  }, [canReply]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível concluir');
      reload();
    } finally {
      setBusy(false);
      setConfirmingClose(false);
    }
  }

  function submit() {
    const content = draft.trim();
    if (!content || !canReply) return;
    run(async () => {
      await reply(content);
      setDraft('');
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  if (error && !conversation) {
    return (
      <div role="alert" className="glass-card flex h-[calc(100dvh-12rem)] min-h-[460px] flex-col items-center justify-center gap-3 p-8 text-center">
        <TriangleAlert className="size-7 text-bad" aria-hidden />
        <p className="font-bold text-ink">Não foi possível abrir a conversa</p>
        <p className="text-sm text-ink-2">{error.message}</p>
        <button type="button" onClick={() => reload()} className={button.lavender}>
          <RotateCcw className="size-4" aria-hidden />
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Conversa aberta" className="glass-card flex h-[calc(100dvh-12rem)] min-h-[460px] min-w-0 flex-col overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Voltar para a lista" className={cn(button.icon, 'lg:hidden')}>
          <ArrowLeft className="size-4" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink">{conversation?.patient.name ?? 'Carregando...'}</p>
          <p className="truncate text-xs text-ink-3" aria-live="polite">
            {typing ? 'A Bia está digitando...' : conversation ? `${formatPhone(conversation.patient.phone)} · ${STATUS_LABEL[conversation.status]}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {confirmingClose ? (
            <>
              <span className="text-xs font-semibold text-ink-2">Encerrar de vez?</span>
              <button type="button" onClick={() => run(() => changeStatus('encerrar'))} disabled={busy} className={button.danger}>
                Encerrar
              </button>
              <button type="button" onClick={() => setConfirmingClose(false)} disabled={busy} className={button.ghost}>
                Cancelar
              </button>
            </>
          ) : (
            <>
              {status === 'bia' && (
                <button type="button" onClick={() => run(() => changeStatus('assumir'))} disabled={busy} className={button.dark}>
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Headset className="size-4" aria-hidden />}
                  Assumir conversa
                </button>
              )}
              {status === 'humano' && (
                <button type="button" onClick={() => run(() => changeStatus('devolver'))} disabled={busy} className={button.lavender}>
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  Devolver à Bia
                </button>
              )}
              {(status === 'bia' || status === 'humano') && (
                <button type="button" onClick={() => setConfirmingClose(true)} disabled={busy} className={button.ghost}>
                  <XCircle className="size-4" aria-hidden />
                  Encerrar
                </button>
              )}
            </>
          )}
        </div>
      </header>

      <div ref={listRef} role="log" aria-live="polite" aria-label="Mensagens" className="flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-lav-50/70 to-blush-50/60 px-5 py-5">
        {!conversation ? (
          <div className="space-y-3" aria-hidden>
            <Skeleton className="h-14 w-2/3" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : (
          messages.map((m) => <PanelBubble key={m.id} message={m} />)
        )}
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit();
        }}
        className="border-t border-line p-4"
      >
        {actionError && (
          <p role="alert" className={cn(alertError, 'mb-2')}>
            {actionError}
          </p>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="reply-input" className="sr-only">
            Resposta da recepção
          </label>
          <textarea
            id="reply-input"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={handleKeyDown}
            placeholder={status === 'encerrada' ? 'Conversa encerrada' : canReply ? 'Responda como recepção...' : 'Assuma a conversa para responder'}
            disabled={!canReply}
            rows={1}
            className={`${field} max-h-32 min-h-[46px] flex-1 resize-none`}
          />
          <button
            type="submit"
            disabled={!draft.trim() || busy || !canReply}
            aria-label="Enviar resposta"
            className="grid size-[46px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-500 to-lav-600 text-white shadow-[0_8px_20px_-8px_rgb(122_92_208/0.9)] transition hover:brightness-110 disabled:opacity-40"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SendHorizontal className="size-4" aria-hidden />}
          </button>
        </div>
      </form>
    </section>
  );
}
