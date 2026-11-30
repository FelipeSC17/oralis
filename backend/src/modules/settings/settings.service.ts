import type { ClinicSettings } from '@prisma/client';
import { clinicInfo as defaults } from '../../config/clinic.js';
import { env } from '../../config/env.js';
import { decryptSecret, encryptSecret, maskSecret } from '../../lib/crypto.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';

const log = logger.child({ module: 'settings' });

export const AI_PROVIDERS = ['auto', 'gemini', 'openai', 'grok', 'deepseek', 'claude'] as const;
export const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type AiProviderChoice = (typeof AI_PROVIDERS)[number];
export type ClaudeEffort = (typeof CLAUDE_EFFORTS)[number];

/**
 * Configurações da clínica (linha única no banco). Na primeira vez são criadas
 * com os valores de config/clinic.ts. Ficam em cache e são recarregadas quando o admin salva.
 */
let cache: ClinicSettings | null = null;

export async function getSettings(): Promise<ClinicSettings> {
  if (cache) return cache;
  cache = await prisma.clinicSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: env.CLINIC_NAME,
      address: defaults.address,
      phone: defaults.phone,
      whatsapp: defaults.whatsapp,
      paymentPix: defaults.payment.pix,
      paymentCards: defaults.payment.cards,
      paymentOther: defaults.payment.other,
      emergencyGuidance: defaults.emergencyGuidance,
    },
  });
  return cache;
}

// ─── Informações da clínica ──────────────────────────────────

export async function getClinicProfile() {
  const s = await getSettings();
  const insurances = await prisma.insurance.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
  return {
    name: s.name,
    address: s.address,
    phone: s.phone,
    whatsapp: s.whatsapp,
    payment: { pix: s.paymentPix, cards: s.paymentCards, other: s.paymentOther },
    emergencyGuidance: s.emergencyGuidance,
    insurances: insurances.map((i) => i.name),
  };
}

export type ClinicProfile = Awaited<ReturnType<typeof getClinicProfile>>;

export async function updateClinicProfile(input: {
  name: string;
  address: string;
  phone: string;
  whatsapp: string;
  paymentPix: string;
  paymentCards: string;
  paymentOther: string;
  emergencyGuidance: string;
}) {
  await getSettings();
  cache = await prisma.clinicSettings.update({ where: { id: 1 }, data: input });
  log.info('Dados da clínica atualizados');
}

// ─── Inteligência artificial ─────────────────────────────────

/** Chave efetiva: a salva no painel; se não houver, a do arquivo .env. */
function resolveKey(stored: string | null, fallback: string | undefined) {
  const fromPanel = stored ? decryptSecret(stored) : null;
  if (stored && !fromPanel) log.warn('Não foi possível ler uma chave salva no painel (APP_SECRET mudou?)');
  if (fromPanel) return { key: fromPanel, source: 'painel' as const };
  if (fallback) return { key: fallback, source: 'env' as const };
  return null;
}

/**
 * IAs que falam o "formato OpenAI" (chat completions com ferramentas): o mesmo código serve para todas.
 * Só mudam o endereço da API e as colunas onde ficam a chave e o modelo.
 */
export const OPENAI_COMPATIBLE = {
  openai: { label: 'GPT', baseUrl: 'https://api.openai.com/v1', keyColumn: 'openaiApiKey', modelColumn: 'openaiModel' },
  grok: { label: 'Grok', baseUrl: 'https://api.x.ai/v1', keyColumn: 'grokApiKey', modelColumn: 'grokModel' },
  deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', keyColumn: 'deepseekApiKey', modelColumn: 'deepseekModel' },
} as const;
export type CompatibleProvider = keyof typeof OPENAI_COMPATIBLE;
export type AiProvider = 'gemini' | 'claude' | CompatibleProvider;

/** Ordem do modo "Automático": a primeira IA com chave cadastrada é a usada. */
const AUTO_ORDER: AiProvider[] = ['gemini', 'openai', 'grok', 'deepseek', 'claude'];

export const AI_LABELS: Record<AiProvider, string> = {
  gemini: 'Gemini',
  claude: 'Claude',
  openai: 'GPT',
  grok: 'Grok',
  deepseek: 'DeepSeek',
};

export type ActiveAi =
  | { provider: 'gemini'; apiKey: string; model: string }
  | { provider: 'claude'; apiKey: string; model: string; effort: ClaudeEffort }
  | { provider: CompatibleProvider; apiKey: string; model: string; baseUrl: string };

function keysOf(s: ClinicSettings) {
  return {
    gemini: resolveKey(s.geminiApiKey, env.GEMINI_API_KEY),
    claude: resolveKey(s.anthropicApiKey, env.ANTHROPIC_API_KEY),
    openai: resolveKey(s.openaiApiKey, undefined),
    grok: resolveKey(s.grokApiKey, undefined),
    deepseek: resolveKey(s.deepseekApiKey, undefined),
  };
}

function activeFor(provider: AiProvider, s: ClinicSettings, keys: ReturnType<typeof keysOf>): ActiveAi | null {
  const key = keys[provider];
  if (!key) return null;
  if (provider === 'gemini') return { provider, apiKey: key.key, model: s.geminiModel };
  if (provider === 'claude') return { provider, apiKey: key.key, model: s.claudeModel, effort: s.claudeEffort as ClaudeEffort };
  const cfg = OPENAI_COMPATIBLE[provider];
  return { provider, apiKey: key.key, model: s[cfg.modelColumn], baseUrl: cfg.baseUrl };
}

/** Qual IA a Bia deve usar agora (ou `null` = sem IA: a Bia passa a conversa para a recepção). */
export async function getActiveAi(): Promise<ActiveAi | null> {
  const s = await getSettings();
  const keys = keysOf(s);
  const choice = s.aiProvider as AiProviderChoice;
  if (choice !== 'auto') return activeFor(choice, s, keys);
  for (const provider of AUTO_ORDER) {
    const active = activeFor(provider, s, keys);
    if (active) return active;
  }
  return null;
}

/** Configuração da IA para a tela do admin (chaves só mascaradas). */
export async function getAiSettingsView() {
  const s = await getSettings();
  const keys = keysOf(s);
  const active = await getActiveAi();
  const keyView = (k: ReturnType<typeof resolveKey>) => (k ? { masked: maskSecret(k.key), source: k.source } : null);
  return {
    provider: s.aiProvider as AiProviderChoice,
    active: active?.provider ?? null,
    gemini: { model: s.geminiModel, key: keyView(keys.gemini) },
    claude: { model: s.claudeModel, effort: s.claudeEffort as ClaudeEffort, key: keyView(keys.claude) },
    openai: { model: s.openaiModel, key: keyView(keys.openai) },
    grok: { model: s.grokModel, key: keyView(keys.grok) },
    deepseek: { model: s.deepseekModel, key: keyView(keys.deepseek) },
  };
}

/** `undefined` = manter; `null` = apagar; texto = nova chave. */
type KeyChange = string | null | undefined;

export async function updateAiSettings(input: {
  provider: AiProviderChoice;
  geminiModel: string;
  claudeModel: string;
  claudeEffort: ClaudeEffort;
  openaiModel: string;
  grokModel: string;
  deepseekModel: string;
  geminiApiKey?: KeyChange;
  anthropicApiKey?: KeyChange;
  openaiApiKey?: KeyChange;
  grokApiKey?: KeyChange;
  deepseekApiKey?: KeyChange;
}) {
  await getSettings();
  const secret = (value: KeyChange) => (value === undefined ? undefined : value === null ? null : encryptSecret(value));
  const change = (value: KeyChange) => (value === undefined ? 'mantida' : value === null ? 'removida' : 'trocada');

  cache = await prisma.clinicSettings.update({
    where: { id: 1 },
    data: {
      aiProvider: input.provider,
      geminiModel: input.geminiModel,
      claudeModel: input.claudeModel,
      claudeEffort: input.claudeEffort,
      openaiModel: input.openaiModel,
      grokModel: input.grokModel,
      deepseekModel: input.deepseekModel,
      geminiApiKey: secret(input.geminiApiKey),
      anthropicApiKey: secret(input.anthropicApiKey),
      openaiApiKey: secret(input.openaiApiKey),
      grokApiKey: secret(input.grokApiKey),
      deepseekApiKey: secret(input.deepseekApiKey),
    },
  });
  // Nunca registrar as chaves no log, só o que mudou.
  log.info(
    {
      provider: input.provider,
      geminiKey: change(input.geminiApiKey),
      claudeKey: change(input.anthropicApiKey),
      gptKey: change(input.openaiApiKey),
      grokKey: change(input.grokApiKey),
      deepseekKey: change(input.deepseekApiKey),
    },
    'Configuração da IA atualizada',
  );
}
