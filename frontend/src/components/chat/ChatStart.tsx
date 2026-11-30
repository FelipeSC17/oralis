'use client';

import { useId, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Loader2, MessageCircle } from 'lucide-react';
import { chatApi } from '@/lib/chat-api';
import type { Conversation } from '@/lib/schemas/chat';
import { alertError, button, field, label } from '@/lib/ui';

const inputClass = field;

/** Primeira tela do simulador: quem é o "paciente" desta conversa. */
export function ChatStart({ onStarted }: { onStarted: (conversation: Conversation) => void }) {
  const id = useId();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onStarted(await chatApi.start({ name, phone }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar a conversa');
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card mx-auto max-w-md p-7"
    >
      <div className="mb-6 flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-lav-400 via-lav-500 to-lav-600 shadow-[0_8px_20px_-8px_rgb(122_92_208/0.8)]">
          <MessageCircle className="size-5 text-white" aria-hidden />
        </div>
        <div>
          <h2 className="text-lg font-bold text-ink">Simular um paciente</h2>
          <p className="text-sm text-ink-2">Como se a pessoa chamasse a clínica no WhatsApp</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-name`} className={label}>
            Nome do paciente
          </label>
          <input
            id={`${id}-name`}
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Maria Oliveira"
            maxLength={100}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-phone`} className={label}>
            WhatsApp
          </label>
          <input
            id={`${id}-phone`}
            className={inputClass}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(11) 98765-4321"
            inputMode="tel"
            maxLength={20}
            required
          />
          <p className="text-xs text-ink-3">Usando o mesmo número, a conversa anterior continua de onde parou.</p>
        </div>

        {error && (
          <p role="alert" className={alertError}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className={`${button.dark} w-full py-3`}
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Começar conversa
        </button>
      </form>
    </motion.div>
  );
}
