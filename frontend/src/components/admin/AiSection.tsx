'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, KeyRound, Loader2, Sparkles } from 'lucide-react';
import { adminApi, type AiInput } from '@/lib/admin-api';
import { cn } from '@/lib/cn';
import { AI_PROVIDER_IDS, type AiProviderId, type AiSettings } from '@/lib/schemas/admin';
import { alertError, button, chip, field } from '@/lib/ui';
import { Field, LoadState, SectionHeader, useAdmin, useAdminResource, useErrorHandler } from './shared';

type ModelField = 'geminiModel' | 'openaiModel' | 'grokModel' | 'deepseekModel' | 'claudeModel';
type KeyFieldName = 'geminiApiKey' | 'openaiApiKey' | 'grokApiKey' | 'deepseekApiKey' | 'anthropicApiKey';

/** As IAs que a Bia pode usar. Cada clínica escolhe a sua e cola a chave. */
const AIS: Record<
  AiProviderId,
  { name: string; company: string; badge: string; keyUrl: string; modelField: ModelField; keyField: KeyFieldName; recommended: string }
> = {
  gemini: {
    name: 'Gemini',
    company: 'Google',
    badge: 'Pago por uso',
    keyUrl: 'https://aistudio.google.com/apikey',
    modelField: 'geminiModel',
    keyField: 'geminiApiKey',
    recommended: 'gemini-3.5-flash',
  },
  openai: {
    name: 'GPT',
    company: 'OpenAI (ChatGPT)',
    badge: 'Pago por uso',
    keyUrl: 'https://platform.openai.com/api-keys',
    modelField: 'openaiModel',
    keyField: 'openaiApiKey',
    recommended: 'gpt-5.4-mini',
  },
  grok: {
    name: 'Grok',
    company: 'xAI',
    badge: 'Pago por uso',
    keyUrl: 'https://console.x.ai',
    modelField: 'grokModel',
    keyField: 'grokApiKey',
    recommended: 'grok-4-1-fast-non-reasoning',
  },
  deepseek: {
    name: 'DeepSeek',
    company: 'DeepSeek',
    badge: 'Pago por uso',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    modelField: 'deepseekModel',
    keyField: 'deepseekApiKey',
    recommended: 'deepseek-chat',
  },
  claude: {
    name: 'Claude',
    company: 'Anthropic',
    badge: 'Pago por uso',
    keyUrl: 'https://platform.claude.com',
    modelField: 'claudeModel',
    keyField: 'anthropicApiKey',
    recommended: 'claude-opus-5-5',
  },
};

const EFFORTS = [
  { value: 'low', label: 'Baixo — mais rápido e barato' },
  { value: 'medium', label: 'Médio — recomendado' },
  { value: 'high', label: 'Alto' },
  { value: 'xhigh', label: 'Muito alto' },
  { value: 'max', label: 'Máximo — mais caro' },
] as const;

type KeyAction = { mode: 'keep' } | { mode: 'replace'; value: string } | { mode: 'remove' };
type FormState = Pick<AiInput, 'provider' | 'claudeEffort' | ModelField>;

const KEEP_ALL = Object.fromEntries(AI_PROVIDER_IDS.map((id) => [id, { mode: 'keep' }])) as Record<AiProviderId, KeyAction>;

/** Bloco de uma chave de API: mostra a atual (mascarada) e permite trocar ou remover. */
function KeyField({
  label,
  info,
  action,
  onChange,
  getUrl,
}: {
  label: string;
  info: AiSettings['gemini']['key'];
  action: KeyAction;
  onChange: (a: KeyAction) => void;
  getUrl: string;
}) {
  const inputId = `${label.replace(/\s+/g, '-')}-input`;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <a href={getUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-lav-700 hover:underline">
          Criar chave
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>

      {info && action.mode === 'keep' ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-field px-4 py-2.5">
          <KeyRound className="size-4 text-good" aria-hidden />
          <span className="tabular text-sm font-semibold text-ink">{info.masked}</span>
          <span className="text-xs text-ink-3">{info.source === 'painel' ? 'salva no painel' : 'do arquivo .env'}</span>
          <span className="ml-auto flex gap-1">
            <button type="button" onClick={() => onChange({ mode: 'replace', value: '' })} className={cn(button.ghost, 'px-3 py-1 text-xs')}>
              Trocar
            </button>
            {info.source === 'painel' && (
              <button type="button" onClick={() => onChange({ mode: 'remove' })} className="rounded-full px-3 py-1 text-xs font-semibold text-bad hover:bg-bad/8">
                Remover
              </button>
            )}
          </span>
        </div>
      ) : action.mode === 'remove' ? (
        <div className="flex items-center justify-between rounded-2xl bg-bad/5 px-4 py-2.5 text-sm text-bad">
          A chave será removida ao salvar.
          <button type="button" onClick={() => onChange({ mode: 'keep' })} className="text-xs font-semibold underline">
            Desfazer
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <label className="sr-only" htmlFor={inputId}>
            {label}
          </label>
          <input
            id={inputId}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="Cole a chave aqui"
            className={field}
            value={action.mode === 'replace' ? action.value : ''}
            onChange={(e) => onChange({ mode: 'replace', value: e.target.value.trim() })}
            maxLength={300}
          />
          {info && (
            <button type="button" onClick={() => onChange({ mode: 'keep' })} className={button.ghost}>
              Cancelar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const keyPayload = (a: KeyAction) => (a.mode === 'keep' ? undefined : a.mode === 'remove' ? null : a.value || undefined);

export function AiSection() {
  const { data, setData, error, reload } = useAdminResource(adminApi.ai);
  const { notify } = useAdmin();
  const handleError = useErrorHandler();
  const [form, setForm] = useState<FormState | null>(null);
  const [keys, setKeys] = useState<Record<AiProviderId, KeyAction>>(KEEP_ALL);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setForm({
      provider: data.provider,
      geminiModel: data.gemini.model,
      openaiModel: data.openai.model,
      grokModel: data.grok.model,
      deepseekModel: data.deepseek.model,
      claudeModel: data.claude.model,
      claudeEffort: data.claude.effort,
    });
    setKeys(KEEP_ALL);
  }, [data]);

  if (!data || !form) return <LoadState error={error} onRetry={reload} />;

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const keyChanges = Object.fromEntries(AI_PROVIDER_IDS.map((id) => [AIS[id].keyField, keyPayload(keys[id])]));
      const result = await adminApi.saveAi({ ...form!, ...keyChanges });
      setData(result);
      notify(result.active ? `IA salva. A Bia agora responde com o ${AIS[result.active].name}.` : 'IA salva, mas nenhuma chave está ativa.');
    } catch (err) {
      setSaveError(handleError(err));
    } finally {
      setSaving(false);
    }
  }

  const choices: { value: AiInput['provider']; label: string; hint: string }[] = [
    { value: 'auto', label: 'Automático', hint: 'Usa a primeira IA que tiver chave cadastrada.' },
    ...AI_PROVIDER_IDS.map((id) => ({ value: id, label: AIS[id].name, hint: AIS[id].company })),
  ];

  return (
    <section>
      <SectionHeader
        title="Inteligência artificial"
        description="Escolha qual IA dá voz à Bia, a recepcionista virtual da clínica. Ela já usa os valores, dentistas, horários e convênios cadastrados aqui na Administração. As alterações valem na próxima mensagem."
      />

      {/* Status atual */}
      <div
        role="status"
        className={cn(
          'mb-6 flex items-center gap-3 rounded-2xl p-4',
          data.active ? 'bg-gradient-to-r from-lav-100 to-blush-50 ring-1 ring-lav-200' : 'bg-warn/8 ring-1 ring-warn/20',
        )}
      >
        <span className={cn('grid size-10 place-items-center rounded-xl', data.active ? 'bg-lav-500 text-white' : 'bg-warn/15 text-warn')}>
          <Sparkles className="size-5" aria-hidden />
        </span>
        <p className="text-sm font-semibold text-ink">
          {data.active
            ? `A Bia está respondendo com o ${AIS[data.active].name}.`
            : 'Nenhuma IA ativa: a Bia passa as conversas do WhatsApp para a recepção. Cadastre uma chave abaixo.'}
        </p>
      </div>

      {/* Escolha da IA */}
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Qual IA usar</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {choices.map((p) => (
            <label
              key={p.value}
              className={cn(
                'cursor-pointer rounded-2xl p-4 ring-1 transition',
                form.provider === p.value ? 'bg-lav-50 ring-2 ring-lav-400' : 'bg-surface ring-line hover:ring-lav-200',
              )}
            >
              <input
                type="radio"
                name="provider"
                value={p.value}
                checked={form.provider === p.value}
                onChange={() => setForm({ ...form, provider: p.value })}
                className="sr-only"
              />
              <span className="block font-bold text-ink">{p.label}</span>
              <span className="text-xs text-ink-3">{p.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Uma caixa por IA: chave e modelo */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {AI_PROVIDER_IDS.map((id) => {
          const ai = AIS[id];
          return (
            <div key={id} className="space-y-4 rounded-2xl bg-surface p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-ink">{ai.name}</h3>
                <span className="text-xs text-ink-3">{ai.company}</span>
                <span className={`${chip} bg-lav-50 text-lav-700`}>{ai.badge}</span>
                {data.active === id && <span className={`${chip} bg-night text-white`}>Em uso</span>}
              </div>
              <KeyField
                label={`Chave do ${ai.name}`}
                info={data[id].key}
                action={keys[id]}
                onChange={(action) => setKeys({ ...keys, [id]: action })}
                getUrl={ai.keyUrl}
              />
              <Field label="Modelo" hint={`Recomendado: ${ai.recommended}`}>
                {(p) => (
                  <input
                    {...p}
                    className={field}
                    value={form[ai.modelField]}
                    onChange={(e) => setForm({ ...form, [ai.modelField]: e.target.value })}
                    maxLength={80}
                  />
                )}
              </Field>
              {id === 'claude' && (
                <Field label="Nível de raciocínio">
                  {(p) => (
                    <select
                      {...p}
                      className={field}
                      value={form.claudeEffort}
                      onChange={(e) => setForm({ ...form, claudeEffort: e.target.value as AiInput['claudeEffort'] })}
                    >
                      {EFFORTS.map((e) => (
                        <option key={e.value} value={e.value}>
                          {e.label}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}
            </div>
          );
        })}
      </div>

      {saveError && (
        <p role="alert" className={`${alertError} mt-5`}>
          {saveError}
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={save} disabled={saving} className={button.dark}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Salvar configuração da IA
        </button>
      </div>
    </section>
  );
}
