import { ApiError, GoogleGenAI, ThinkingLevel, type Content, type GenerateContentConfig, type Part } from '@google/genai';
import { z } from 'zod/v4';
import { logger } from '../../lib/logger.js';
import { getClinicInfo } from '../agenda/agenda.service.js';
import { getClinicProfile } from '../settings/settings.service.js';
import type { Responder } from '../conversas/responder.js';
import { buildDateContext, buildSystemPrompt } from './bia.prompt.js';
import { FAILED, MAX_TOOL_ROUNDS, toTurns } from './bia.shared.js';
import { createBiaTools, type BiaTool } from './bia.tools.js';

const log = logger.child({ module: 'bia-gemini' });

/** Teto da resposta: mensagem de WhatsApp é curta (evita textões, código e gasto à toa). */
const MAX_OUTPUT_TOKENS = 1000;

/**
 * Fila de modelos: primeiro o escolhido no painel, depois estes (os mais rápidos do plano grátis
 * medidos em 04/11/2026: 3.5-flash ~4 s, 3.6-flash ~5 s, 3.5-flash-lite ~11 s). O plano grátis vive
 * sobrecarregado ("high demand"): quem falhar fica de fora por 1 hora e a Bia segue para o próximo na hora.
 */
const FALLBACK_MODELS = ['gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const MODEL_PAUSE_MS = 60 * 60 * 1000;
const MAX_MODEL_ATTEMPTS = 3;
/** Modelos em pausa, valendo para todas as conversas. */
const pausedUntil = new Map<string, number>();

/**
 * Cada chamada tem prazo e uma tentativa só (quem tenta de novo é a fila de modelos). Sem isso, a biblioteca
 * tenta 5 vezes com esperas de até 60 s. 10 s é o mínimo que o Google aceita.
 */
const HTTP_OPTIONS = { timeout: 12_000, retryOptions: { attempts: 1 } };

/** Modelos a tentar agora, na ordem: os que não estão em pausa (se todos estiverem, a fila inteira). */
function modelQueue(chosen: string): string[] {
  const all = [...new Set([chosen, ...FALLBACK_MODELS])];
  const ready = all.filter((m) => (pausedUntil.get(m) ?? 0) <= Date.now());
  return (ready.length > 0 ? ready : all).slice(0, MAX_MODEL_ATTEMPTS);
}

/** Sobrecarga, limite, demora ou modelo que saiu do ar: vale tentar o próximo da fila. */
function isTransient(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 404 || err.status === 429 || err.status >= 500;
  return err instanceof Error && /abort|timeout|timed out|fetch failed/i.test(`${err.name} ${err.message}`);
}

/** Valida o que o Gemini mandou para a ferramenta e executa; erros viram texto para a IA explicar. */
async function runTool(tool: BiaTool | undefined, name: string, args: unknown): Promise<string> {
  if (!tool) return `ERRO: ferramenta "${name}" não existe.`;
  const parsed = tool.inputSchema.safeParse(args ?? {});
  if (!parsed.success) {
    return `ERRO: dados inválidos para ${name}: ${parsed.error.issues.map((i) => i.message).join('; ')}`;
  }
  return tool.run(parsed.data);
}

/**
 * A Bia com Gemini (Google). Tem plano gratuito no Google AI Studio.
 * Aqui o vai-e-vem das ferramentas é feito à mão: o Gemini pede uma ou mais
 * ferramentas, o código executa, devolve os resultados e repete até vir a resposta em texto.
 */
export function createGeminiResponder({ apiKey, model }: { apiKey: string; model: string }): Responder {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async reply(context) {
      const [clinic, info] = await Promise.all([getClinicInfo(), getClinicProfile()]);
      const tools = createBiaTools(context);
      const byName = new Map(tools.map((t) => [t.name, t]));
      const startedAt = Date.now();

      const contents: Content[] = toTurns(context.history).map((t) => ({
        role: t.role === 'user' ? 'user' : 'model',
        parts: [{ text: t.text }],
      }));

      const configFor = (m: string): GenerateContentConfig => ({
        httpOptions: HTTP_OPTIONS,
        systemInstruction: `${buildSystemPrompt(clinic, info)}\n\n${buildDateContext()}`,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        // Conversa de chat: raciocínio curto deixa a resposta bem mais rápida (modelos Gemini 3+).
        ...(/^gemini-[3-9]/.test(m) && { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
        tools: [
          {
            functionDeclarations: tools.map((t) => ({
              name: t.name,
              description: t.description,
              parametersJsonSchema: z.toJSONSchema(t.inputSchema),
            })),
          },
        ],
      });

      const queue = modelQueue(model);
      let activeModel = queue[0]!;

      /** Primeira chamada: percorre a fila até um modelo responder. */
      const firstCall = async () => {
        for (let i = 0; i < queue.length; i++) {
          activeModel = queue[i]!;
          try {
            return await ai.models.generateContent({ model: activeModel, contents, config: configFor(activeModel) });
          } catch (err) {
            if (!isTransient(err) || i === queue.length - 1) throw err;
            pausedUntil.set(activeModel, Date.now() + MODEL_PAUSE_MS);
            log.warn(
              { status: err instanceof ApiError ? err.status : undefined, from: activeModel, to: queue[i + 1] },
              'Modelo indisponível; usando o próximo da fila',
            );
          }
        }
        throw new Error('Nenhum modelo disponível');
      };

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          // Só troca de modelo no início da resposta: no meio do vai-e-vem das ferramentas
          // as "assinaturas" de raciocínio pertencem ao modelo que começou.
          const response =
            round === 0 ? await firstCall() : await ai.models.generateContent({ model: activeModel, contents, config: configFor(activeModel) });
          const calls = response.functionCalls ?? [];

          if (calls.length === 0) {
            log.info(
              {
                conversationId: context.conversationId,
                model: activeModel,
                rounds: round + 1,
                ms: Date.now() - startedAt,
                tokens: response.usageMetadata?.totalTokenCount,
              },
              'Bia (Gemini) respondeu',
            );
            const text = response.text?.trim();
            if (!text) {
              log.warn({ block: response.promptFeedback?.blockReason }, 'Gemini respondeu sem texto');
            }
            return text || FAILED;
          }

          // Guarda a resposta do modelo como veio (inclui as "assinaturas" do raciocínio,
          // que o Gemini exige de volta junto com os resultados das ferramentas).
          const modelContent = response.candidates?.[0]?.content;
          if (modelContent) contents.push(modelContent);

          // Executa uma por vez, na ordem pedida (agendar e remarcar mexem na mesma agenda).
          const results: Part[] = [];
          for (const call of calls) {
            const name = call.name ?? '';
            const output = await runTool(byName.get(name), name, call.args);
            results.push({ functionResponse: { id: call.id, name, response: { output } } });
          }
          contents.push({ role: 'user', parts: results });
        }

        log.warn({ conversationId: context.conversationId }, 'Bia (Gemini) excedeu o limite de ferramentas');
        return FAILED;
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 429) {
            log.warn('Limite do plano gratuito do Gemini atingido (muitas mensagens por minuto/dia)');
            return FAILED;
          }
          if (err.status >= 500) {
            log.warn({ status: err.status }, 'Gemini sobrecarregado (inclusive o modelo reserva)');
            return FAILED;
          }
          if (err.status === 400 || err.status === 401 || err.status === 403) {
            log.error({ status: err.status, message: err.message }, 'Gemini recusou a chamada (confira GEMINI_API_KEY e GEMINI_MODEL)');
          } else {
            log.error({ status: err.status, message: err.message }, 'Erro na API do Gemini');
          }
        } else if (isTransient(err)) {
          log.warn({ message: err instanceof Error ? err.message : String(err) }, 'Gemini demorou demais para responder');
        } else {
          log.error({ err }, 'Falha ao gerar resposta da Bia (Gemini)');
        }
        return FAILED;
      }
    },
  };
}
