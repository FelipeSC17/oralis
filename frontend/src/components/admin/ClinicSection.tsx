'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import type { ClinicForm } from '@/lib/schemas/admin';
import { alertError, button, field } from '@/lib/ui';
import { Field, LoadState, SectionHeader, useAdmin, useAdminResource, useErrorHandler } from './shared';

/** Dados da clínica que a Bia informa aos pacientes. */
export function ClinicSection() {
  const { data, error, reload } = useAdminResource(adminApi.clinic);
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [form, setForm] = useState<ClinicForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (!form) return <LoadState error={error} onRetry={reload} />;

  const set = (key: keyof ClinicForm) => (value: string) => setForm({ ...form, [key]: value });

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await adminApi.saveClinic(form!);
      notify('Dados da clínica salvos. A Bia já usa as novas informações.');
    } catch (err) {
      setSaveError(handleError(err));
    } finally {
      setSaving(false);
    }
  }

  const text = (key: keyof ClinicForm, max: number, props: Record<string, unknown> = {}) =>
    function Input(p: { id: string }) {
      return <input {...p} {...props} className={field} value={form![key]} onChange={(e) => set(key)(e.target.value)} maxLength={max} />;
    };

  return (
    <form onSubmit={save} noValidate>
      <SectionHeader title="Clínica" description="Contatos, formas de pagamento e orientação de emergência que a Bia passa aos pacientes." />

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Nome da clínica">{text('name', 80)}</Field>
        <Field label="Telefone fixo" hint="A Bia indica este número para emergências e dúvidas que ela não souber.">
          {text('phone', 30, { inputMode: 'tel' })}
        </Field>
        <Field label="Endereço" className="md:col-span-2">{text('address', 200)}</Field>
        <Field label="WhatsApp">{text('whatsapp', 30, { inputMode: 'tel' })}</Field>
      </div>

      <h3 className="mt-8 text-sm font-bold uppercase tracking-wider text-ink-3">Formas de pagamento</h3>
      <div className="mt-3 grid gap-5 md:grid-cols-3">
        <Field label="Pix">{text('paymentPix', 200)}</Field>
        <Field label="Cartões">{text('paymentCards', 200)}</Field>
        <Field label="Outras formas" hint="Deixe em branco se não houver.">{text('paymentOther', 200)}</Field>
      </div>

      <h3 className="mt-8 text-sm font-bold uppercase tracking-wider text-ink-3">Emergências</h3>
      <Field label="Orientação de emergência" className="mt-3" hint="O que a Bia deve dizer em casos de dor forte, inchaço, sangramento ou trauma.">
        {(p) => (
          <textarea
            {...p}
            rows={3}
            className={field}
            value={form.emergencyGuidance}
            onChange={(e) => set('emergencyGuidance')(e.target.value)}
            maxLength={600}
          />
        )}
      </Field>

      {saveError && (
        <p role="alert" className={`${alertError} mt-5`}>
          {saveError}
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={saving} className={button.dark}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Salvar alterações
        </button>
      </div>
    </form>
  );
}
