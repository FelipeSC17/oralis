import Anthropic from '@anthropic-ai/sdk';
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { logger } from '../../lib/logger.js';
import { getClinicInfo } from '../agenda/agenda.service.js';
import { getClinicProfile, type ClaudeEffort } from '../settings/settings.service.js';
import type { Responder } from '../conversas/responder.js';
import { buildDateContext, buildSystemPrompt } from './bia.prompt.js';
import { FAILED, MAX_TOOL_ROUNDS, REFUSED, toTurns } from './bia.shared.js';
import { createBiaTools } from './bia.tools.js';

const log = logger.child({ module: 'bia-claude' });

/**
 * A Bia com Claude (Anthropic, pago por uso) + ferramentas da agenda.
 * O "tool runner" do SDK cuida do vai-e-vem: a IA pede uma ferramenta,
 * o código executa (ex.: consulta horários), devolve o resultado e repete até a resposta final.
 */
export function createClaudeResponder({ apiKey, model, effort }: { apiKey: string; model: string; effort: ClaudeEffort }): Responder {
  const client = new Anthropic({ apiKey, timeout: 90_000, maxRetries: 2 });

  return {
    async reply(context) {
      const [clinic, info] = await Promise.all([getClinicInfo(), getClinicProfile()]);
      const startedAt = Date.now();

      try {
        const final = await client.beta.messages.toolRunner({
          model,
          // Mensagem de WhatsApp é curta; o teto evita textões e gasto à toa (o raciocínio conta dentro dele).
          max_tokens: 2000,
          output_config: { effort },
          // Se o modelo recusar por segurança, a API tenta automaticamente outro modelo.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          // Reaproveita o início da conversa (instruções + catálogo) entre mensagens.
          cache_control: { type: 'ephemeral' },
          system: [
            { type: 'text', text: buildSystemPrompt(clinic, info) },
            { type: 'text', text: buildDateContext() },
          ],
          tools: createBiaTools(context).map((tool) => betaZodTool(tool)),
          messages: toTurns(context.history).map((t) => ({ role: t.role, content: t.text })),
          max_iterations: MAX_TOOL_ROUNDS,
        });

        log.info(
          {
            conversationId: context.conversationId,
            stop: final.stop_reason,
            ms: Date.now() - startedAt,
            inputTokens: final.usage.input_tokens,
            cachedTokens: final.usage.cache_read_input_tokens,
            outputTokens: final.usage.output_tokens,
          },
          'Bia (Claude) respondeu',
        );

        if (final.stop_reason === 'refusal') return REFUSED;

        const text = final.content
          .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text')
          .map((block) => block.text)
          .join('\n')
          .trim();
        return text || FAILED;
      } catch (err) {
        if (err instanceof Anthropic.AuthenticationError) {
          log.error('Chave do Claude inválida (ANTHROPIC_API_KEY). Confira o arquivo backend/.env');
        } else if (err instanceof Anthropic.RateLimitError) {
          log.warn('Limite de uso do Claude atingido; tente novamente em instantes');
        } else if (err instanceof Anthropic.APIError) {
          log.error({ status: err.status, message: err.message }, 'Erro na API do Claude');
        } else {
          log.error({ err }, 'Falha ao gerar resposta da Bia (Claude)');
        }
        return FAILED;
      }
    },
  };
}
