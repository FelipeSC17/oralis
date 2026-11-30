'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RotateCcw, SendHorizontal, Sparkles, TriangleAlert, UserRoundPlus } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBackendStatus } from '@/hooks/useBackendStatus';
import { useConversation } from '@/hooks/useConversation';
import { agendaApi } from '@/lib/agenda-api';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/dates';
import { button, field } from '@/lib/ui';
import type { ChatMessage } from '@/lib/schemas/chat';
import { AI_NAMES } from '@/lib/schemas/health';

const MAX_LENGTH = 1000;

/** Sugestões para testar rápido (na Etapa 5 a Bia passa a entender de verdade). */
const SUGGESTIONS = [
  'Quanto custa uma limpeza?',
  'Quero agendar uma avaliação',
  'Vocês aceitam convênio?',
  'Tenho dor de dente, o que faço?',
];

const ROLE_LABEL: Record<ChatMessage['role'], string> = {
  paciente: 'Você',
  bia: 'Bia',
  atendente: 'Recepção',
  sistema: 'Sistema',
  automatica: 'Mensagem automática da clínica',
};

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'paciente';
  if (message.role === 'sistema') {
    return <p className="mx-auto my-2 max-w-sm rounded-full bg-field px-3 py-1 text-center text-xs text-ink-3">{message.content}</p>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn('flex', mine ? 'justify-end' : 'justify-start')}
    >
      <div
        className={cn(
          'max-w-[85%] rounded-3xl px-4 py-2.5 text-sm sm:max-w-[70%]',
          mine
            ? 'rounded-br-lg bg-gradient-to-br from-night-2 to-night text-white shadow-[0_8px_20px_-12px_rgb(30_26_43/0.8)]'
            : message.role === 'bia'
              ? 'rounded-bl-lg bg-surface text-ink shadow-sm ring-1 ring-lav-200'
              : message.role === 'automatica'
                ? 'rounded-bl-lg bg-gradient-to-br from-blush-50 to-lav-50 text-ink shadow-sm ring-1 ring-blush-300/60'
                : 'rounded-bl-lg bg-good/10 text-ink',
        )}
      >
        <span className="sr-only">{ROLE_LABEL[message.role]} disse: </span>
        {message.role === 'automatica' && (
          <span aria-hidden className="mb-1 inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#9a5a37] ring-1 ring-blush-300/50">
            Mensagem automática
          </span>
        )}
        {message.role === 'atendente' && <p aria-hidden className="mb-0.5 text-[10px] font-semibold text-good">Recepção</p>}
        {/* O React escapa o texto automaticamente (sem risco de HTML injetado). */}
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        <p className={cn('mt-1 text-right text-[10px]', mine ? 'text-white/60' : 'text-ink-3')}>{message.time}</p>
      </div>
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex justify-start"
      role="status"
      aria-label="A Bia está digitando"
    >
      <div className="flex items-center gap-1 rounded-3xl rounded-bl-lg bg-surface px-4 py-3.5 shadow-sm ring-1 ring-lav-200">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-1.5 rounded-full bg-lav-500"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </div>
    </motion.div>
  );
}

interface Props {
  conversationId: string;
  onNewConversation: () => void;
}

export function ChatWindow({ conversationId, onNewConversation }: Props) {
  const { conversation, messages, typing, error, send, reload } = useConversation(conversationId);
  const backend = useBackendStatus();
  const aiMode = backend.state === 'online' ? backend.health.bia : null;
  const [clinicName, setClinicName] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  // Nome cadastrado em Administração → Clínica (o paciente fala com a clínica, não com o sistema).
  useEffect(() => {
    const controller = new AbortController();
    agendaApi
      .clinic(controller.signal)
      .then((c) => setClinicName(c.name))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Rola até a última mensagem sempre que chega algo novo.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, typing]);

  async function submit(text: string) {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await send(content);
      setDraft('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Não foi possível enviar');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter envia; Shift+Enter quebra a linha.
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit(draft);
    }
  }

  if (error && !conversation) {
    return (
      <div role="alert" className="glass-card mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <TriangleAlert className="size-7 text-bad" aria-hidden />
        <p className="font-bold text-ink">{error.notFound ? 'Conversa não encontrada' : 'Não foi possível abrir a conversa'}</p>
        <p className="text-sm text-ink-2">{error.message}</p>
        <div className="flex gap-2">
          {!error.notFound && (
            <button type="button" onClick={() => reload()} className={button.lavender}>
              <RotateCcw className="size-4" aria-hidden />
              Tentar novamente
            </button>
          )}
          <button type="button" onClick={onNewConversation} className={button.dark}>
            Nova conversa
          </button>
        </div>
      </div>
    );
  }

  const closed = conversation?.status === 'encerrada';

  return (
    <section
      aria-label="Conversa com a Bia"
      className="glass-card mx-auto flex h-[calc(100dvh-12rem)] min-h-[460px] max-w-3xl flex-col overflow-hidden"
    >
      {/* Cabeçalho */}
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <div className="relative">
          <div className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-lav-400 via-lav-500 to-lav-600 shadow-[0_8px_20px_-8px_rgb(122_92_208/0.8)]">
            <Sparkles className="size-5 text-white" aria-hidden />
          </div>
          <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface bg-good" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
            {conversation?.status === 'humano' ? 'Recepção' : 'Bia'}
            {clinicName && ` · ${clinicName}`}
            {aiMode && conversation?.status !== 'humano' && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-medium',
                  aiMode !== 'provisoria' ? 'bg-good/8 text-good ring-1 ring-good/15' : 'bg-warn/8 text-warn ring-1 ring-warn/15',
                )}
                title={aiMode === 'provisoria' ? 'Cadastre a chave da IA em Administração → Inteligência artificial' : undefined}
              >
                {aiMode === 'provisoria' ? 'IA desligada (sem chave)' : `IA ativa · ${AI_NAMES[aiMode]}`}
              </span>
            )}
          </p>
          <p className="truncate text-xs text-ink-3" aria-live="polite">
            {typing ? 'digitando...' : conversation ? `Paciente: ${conversation.patient.name} · ${formatPhone(conversation.patient.phone)}` : 'Carregando...'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewConversation}
          className={button.ghost}
        >
          <UserRoundPlus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Outro paciente</span>
        </button>
      </header>

      {/* Mensagens */}
      <div ref={listRef} role="log" aria-live="polite" aria-label="Mensagens" className="flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-lav-50/70 to-blush-50/60 px-5 py-5">
        {!conversation ? (
          <div className="space-y-3" aria-hidden>
            <Skeleton className="h-14 w-2/3" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} />)
        )}
        <AnimatePresence>{typing && <TypingIndicator />}</AnimatePresence>
      </div>

      {/* Sugestões rápidas */}
      {conversation && messages.length <= 2 && !closed && (
        <div className="flex flex-wrap gap-2 bg-blush-50/60 px-5 pb-3" aria-label="Sugestões de mensagem">
          {SUGGESTIONS.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => submit(text)}
              disabled={sending}
              className="shrink-0 rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold text-lav-700 shadow-sm ring-1 ring-lav-200 transition hover:bg-lav-50"
            >
              {text}
            </button>
          ))}
        </div>
      )}

      {/* Campo de mensagem */}
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit(draft);
        }}
        className="border-t border-line p-4"
      >
        {sendError && (
          <p role="alert" className="mb-2 text-xs font-medium text-bad">
            {sendError}
          </p>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Mensagem
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={handleKeyDown}
            placeholder={closed ? 'Conversa encerrada' : 'Digite sua mensagem...'}
            disabled={!conversation || closed}
            rows={1}
            className={`${field} max-h-32 min-h-[46px] flex-1 resize-none`}
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending || !conversation || closed}
            aria-label="Enviar mensagem"
            className="grid size-[46px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-lav-500 to-lav-600 text-white shadow-[0_8px_20px_-8px_rgb(122_92_208/0.9)] transition hover:brightness-110 disabled:opacity-40"
          >
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SendHorizontal className="size-4" aria-hidden />}
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-ink-3">Enter envia · Shift+Enter quebra a linha</p>
      </form>
    </section>
  );
}
