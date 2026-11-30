'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { adminApi } from '@/lib/admin-api';
import type { StaffRole } from '@/lib/schemas/admin';
import { alertError, button, chip, field } from '@/lib/ui';
import { Field, LoadState, SectionHeader, useAdmin, useAdminResource, useErrorHandler } from './shared';

const ROLE_LABEL: Record<StaffRole, string> = { administrador: 'Administração', recepcao: 'Recepção' };

/** Contas de quem entra no sistema. A recepção só existe depois de criada aqui. */
export function TeamSection() {
  const { user: me } = useAuth();
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const { data, error, reload } = useAdminResource(adminApi.staff);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('recepcao');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await adminApi.createStaff({ name, email, password, role });
      setName('');
      setEmail('');
      setPassword('');
      notify('Conta criada.');
      reload();
    } catch (err) {
      setFormError(handleError(err));
    } finally {
      setBusy(false);
    }
  }

  async function act(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setFormError(null);
    try {
      await action();
      notify(message);
      setResetId(null);
      setNewPassword('');
      setConfirmDelete(null);
      reload();
    } catch (err) {
      setFormError(handleError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <SectionHeader title="Equipe" description="Crie o acesso da recepção. Ela entra escolhendo o perfil Recepção na tela de login." />

      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <ul className="space-y-2">
          {data.map((person) => (
            <li key={person.id} className="rounded-2xl bg-surface p-4 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">
                    {person.name}
                    {person.id === me.id && <span className="ml-2 text-xs font-medium text-ink-3">(você)</span>}
                  </p>
                  <p className="truncate text-xs text-ink-3">{person.email}</p>
                </div>
                <span className={`${chip} ${person.role === 'administrador' ? 'bg-night text-white' : 'bg-lav-100 text-lav-700'}`}>{ROLE_LABEL[person.role]}</span>
                {person.id !== me.id &&
                  (confirmDelete === person.id ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => act(() => adminApi.deleteStaff(person.id), 'Conta removida.')} className={button.danger}>
                        Remover de vez
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className={button.ghost}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => setResetId(resetId === person.id ? null : person.id)} className={button.ghost}>
                        <KeyRound className="size-4" aria-hidden />
                        Nova senha
                      </button>
                      <button type="button" aria-label={`Remover ${person.name}`} onClick={() => setConfirmDelete(person.id)} className={button.icon}>
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </>
                  ))}
              </div>
              {resetId === person.id && (
                <form
                  className="mt-3 flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act(() => adminApi.resetStaffPassword(person.id, newPassword), 'Senha alterada. Os acessos abertos dessa pessoa foram encerrados.');
                  }}
                >
                  <Field label="Nova senha" className="min-w-52 flex-1">
                    {(p) => <input {...p} type="password" autoComplete="new-password" className={field} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} maxLength={128} />}
                  </Field>
                  <button type="submit" disabled={busy || !newPassword} className={button.dark}>
                    Salvar senha
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={create} className="mt-6 grid gap-4 rounded-2xl bg-lav-50/70 p-5 ring-1 ring-lav-200 sm:grid-cols-2" noValidate>
        <h3 className="flex items-center gap-2 font-bold text-ink sm:col-span-2">
          <UserPlus className="size-4" aria-hidden />
          Nova conta
        </h3>
        <Field label="Nome">{(p) => <input {...p} className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />}</Field>
        <Field label="E-mail">{(p) => <input {...p} type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="off" />}</Field>
        <Field label="Senha" hint="Pelo menos 8 caracteres, com letras e números.">
          {(p) => <input {...p} type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} autoComplete="new-password" />}
        </Field>
        <Field label="Perfil">
          {(p) => (
            <select {...p} className={field} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              <option value="recepcao">Recepção</option>
              <option value="administrador">Administração</option>
            </select>
          )}
        </Field>
        {formError && (
          <p role="alert" className={`${alertError} sm:col-span-2`}>
            {formError}
          </p>
        )}
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy || !name || !email || !password} className={button.dark}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Criar conta
          </button>
        </div>
      </form>
    </section>
  );
}
