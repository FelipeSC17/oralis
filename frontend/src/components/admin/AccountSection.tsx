'use client';

import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import type { AdminUser } from '@/lib/schemas/admin';
import { alertError, button, field } from '@/lib/ui';
import { Field, SectionHeader, useAdmin, useErrorHandler } from './shared';

/** Dados da conta e troca de senha. */
export function AccountSection({ user }: { user: AdminUser }) {
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== confirm) return setError('A nova senha e a confirmação não conferem');
    setBusy(true);
    try {
      await adminApi.changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      notify('Senha alterada. Outros acessos abertos foram encerrados.');
    } catch (err) {
      setError(handleError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <SectionHeader title="Minha conta" description={`Conectado como ${user.name} (${user.email}).`} />
      <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
        <Field label="Senha atual">
          {(p) => <input {...p} type="password" autoComplete="current-password" className={field} value={current} onChange={(e) => setCurrent(e.target.value)} maxLength={128} />}
        </Field>
        <Field label="Nova senha" hint="Pelo menos 8 caracteres, com letras e números.">
          {(p) => <input {...p} type="password" autoComplete="new-password" className={field} value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} />}
        </Field>
        <Field label="Confirme a nova senha">
          {(p) => <input {...p} type="password" autoComplete="new-password" className={field} value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={128} />}
        </Field>
        {error && (
          <p role="alert" className={alertError}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || !current || !next} className={button.dark}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Trocar senha
        </button>
      </form>
    </section>
  );
}
