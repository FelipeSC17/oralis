'use client';

import { createContext, useCallback, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { button, label as labelClass } from '@/lib/ui';

// ─── Contexto do painel ──────────────────────────────────────

interface AdminContextValue {
  /** Mostra um aviso rápido (ex.: "Salvo!"). */
  notify: (message: string) => void;
  /** Sessão expirou: volta para a tela de login. */
  onUnauthorized: () => void;
}

export const AdminContext = createContext<AdminContextValue>({ notify: () => {}, onUnauthorized: () => {} });
export const useAdmin = () => useContext(AdminContext);

/** Mensagem de erro amigável; se a sessão caiu, manda para o login. */
export function useErrorHandler() {
  const { onUnauthorized } = useAdmin();
  return useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) onUnauthorized();
      return err instanceof Error ? err.message : 'Algo deu errado';
    },
    [onUnauthorized],
  );
}

/** Carrega um dado do painel, com estados de carregando/erro e recarga. */
export function useAdminResource<T>(load: () => Promise<T>) {
  const handleError = useErrorHandler();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    load()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(handleError(err)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  return { data, setData, error, reload: () => setVersion((v) => v + 1) };
}

// ─── Componentes visuais ─────────────────────────────────────

export function SectionHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-ink">{title}</h2>
        <p className="mt-0.5 max-w-2xl text-sm text-ink-2">{description}</p>
      </div>
      {actions}
    </div>
  );
}

export function LoadState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-bad/5 p-8 text-center">
        <TriangleAlert className="size-6 text-bad" aria-hidden />
        <p className="text-sm font-medium text-bad">{error}</p>
        <button type="button" onClick={onRetry} className={button.lavender}>
          <RotateCcw className="size-4" aria-hidden />
          Tentar novamente
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3" role="status" aria-label="Carregando">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  );
}

/** Campo com rótulo e dica, ligados ao input por id (acessível). */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: (props: { id: string; 'aria-describedby'?: string }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children({ id, 'aria-describedby': hintId })}
      {hint && (
        <p id={hintId} className="text-xs text-ink-3">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Interruptor liga/desliga acessível (role="switch"). */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-40',
        checked ? 'bg-lav-500' : 'bg-line ring-1 ring-ink-3/20',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-white shadow transition',
          checked ? 'translate-x-[1.375rem]' : 'translate-x-0.5',
        )}
        aria-hidden
      />
    </button>
  );
}

/** Formata centavos para o campo de preço: 18000 → "180,00". */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

/** Lê o campo de preço: "1.250,50" → 125050. Retorna null se inválido. */
export function inputToCents(value: string): number | null {
  const normalized = value.trim().replace(/\s|R\$/g, '').replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}
