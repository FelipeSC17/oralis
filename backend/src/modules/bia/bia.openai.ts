import { z } from 'zod/v4';
import { logger } from '../../lib/logger.js';
import { getClinicInfo } from '../agenda/agenda.service.js';
import { AI_LABELS, getClinicProfile, type CompatibleProvider } from '../settings/settings.service.js';
import type { Responder } from '../conversas/responder.js';
import { buildDateContext, buildSystemPrompt } from './bia.prompt.js';
import { FAILED, MAX_TOOL_ROUNDS, toTurns } from './bia.shared.js';
import { createBiaTools, type BiaTool } from './bia.tools.js';

const log = logger.child({ module: 'bia-openai' });

/** Prazo de cada chamada: o paciente não pode ficar esperando. */
const TIMEOUT_MS = 30_000;

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

type ChatResponse = {
  choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] }; finish_reason?: string }[];
  usage?: { total_tokens?: number };
};

/** JSON Schema da ferramenta no formato que essas APIs aceitam (sem o cabeçalho "$schema"). */
function parametersOf(tool: BiaTool) {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(tool.inputSchema) as Record<string, unknown>;
  return schema;
}

async function runTool(tool: BiaTool | undefined, name: string, rawArgs: string): Promise<string> {
  if (!tool) return `ERRO: ferramenta "${name}" não existe.`;
  let args: unknown;
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {};
  } catch {
    return `ERRO: os dados enviados para ${name} não são um JSON válido.`;
  }
  const parsed = tool.inputSchema.safeParse(args ?? {});
  if (!parsed.success) {
    return `ERRO: dados inválidos para ${name}: ${parsed.error.issues.map((i) => i.message).join('; ')}`;
  }
  return tool.run(parsed.data);
}

/**
 * A Bia com GPT (OpenAI), Grok (xAI) ou DeepSeek. As três seguem o mesmo formato
 * ("chat completions" com ferramentas), então muda só o endereço da API.
 */
export function createOpenAiCompatibleResponder({
  provider,
  apiKey,
  model,
  baseUrl,
}: {
  provider: CompatibleProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}): Responder {
  const label = AI_LABELS[provider];

  async function call(messages: ChatMessage[], tools: BiaTool[]): Promise<ChatResponse> {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages,
        // Mensagem de WhatsApp é curta: o teto evita textões e gasto à toa.
        max_completion_tokens: 1000,
        tools: tools.map((t) => ({
          type: 'function',
          function: { name: t.name, description: t.description, parameters: parametersOf(t) },
        })),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // Só o começo da mensagem de erro: nunca a chave.
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, detail });
    }
    return (await res.json()) as ChatResponse;
  }

  return {
    async reply(context) {
      const [clinic, info] = await Promise.all([getClinicInfo(), getClinicProfile()]);
      const tools = createBiaTools(context);
      const byName = new Map(tools.map((t) => [t.name, t]));
      const startedAt = Date.now();

      const messages: ChatMessage[] = [
        { role: 'system', content: `${buildSystemPrompt(clinic, info)}\n\n${buildDateContext()}` },
        ...toTurns(context.history).map((t): ChatMessage => ({ role: t.role, content: t.text }) as ChatMessage),
      ];

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const response = await call(messages, tools);
          const message = response.choices?.[0]?.message;
          const calls = message?.tool_calls ?? [];

          if (calls.length === 0) {
            log.info(
              { conversationId: context.conversationId, provider, model, rounds: round + 1, ms: Date.now() - startedAt, tokens: response.usage?.total_tokens },
              `Bia (${label}) respondeu`,
            );
            return message?.content?.trim() || FAILED;
          }

          messages.push({ role: 'assistant', content: message?.content ?? null, tool_calls: calls });
          // Uma por vez, na ordem pedida (agendar e remarcar mexem na mesma agenda).
          for (const toolCall of calls) {
            const name = toolCall.function?.name ?? '';
            const output = await runTool(byName.get(name), name, toolCall.function?.arguments ?? '');
            messages.push({ role: 'tool', tool_call_id: toolCall.id, content: output });
          }
        }
        log.warn({ conversationId: context.conversationId, provider }, `Bia (${label}) excedeu o limite de ferramentas`);
        return FAILED;
      } catch (err) {
        const status = (err as { status?: number }).status;
        const detail = (err as { detail?: string }).detail;
        if (status === 401 || status === 403) {
          log.error({ provider, status }, `Chave do ${label} recusada: confira em Administração → Inteligência artificial`);
        } else if (status === 402 || status === 429) {
          log.warn({ provider, status, detail }, `${label} sem crédito ou no limite de uso`);
        } else if (status) {
          log.error({ provider, status, detail }, `Erro na API do ${label} (confira o nome do modelo)`);
        } else {
          log.error({ provider, message: err instanceof Error ? err.message : String(err) }, `Falha ao falar com o ${label}`);
        }
        return FAILED;
      }
    },
  };
}
