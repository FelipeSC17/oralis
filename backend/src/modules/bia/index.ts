import { noAiReply, type Responder } from '../conversas/responder.js';
import { AI_LABELS, getActiveAi, type ActiveAi } from '../settings/settings.service.js';
import { createClaudeResponder } from './bia.claude.js';
import { createGeminiResponder } from './bia.gemini.js';
import { createOpenAiCompatibleResponder } from './bia.openai.js';

/** Cria o "cérebro" certo para a configuração atual. */
function build(ai: ActiveAi): Responder {
  switch (ai.provider) {
    case 'gemini':
      return createGeminiResponder({ apiKey: ai.apiKey, model: ai.model });
    case 'claude':
      return createClaudeResponder({ apiKey: ai.apiKey, model: ai.model, effort: ai.effort });
    default:
      return createOpenAiCompatibleResponder(ai);
  }
}

/**
 * A Bia confere a configuração a cada mensagem (lida do painel do administrador).
 * Trocar a IA, o modelo ou a chave no painel vale na próxima mensagem, sem reiniciar.
 * O cliente da IA é reaproveitado enquanto a configuração não mudar.
 * Sem nenhuma IA configurada, ela avisa o paciente uma vez e passa a conversa para a recepção.
 */
export function createBiaResponder(): Responder {
  let current: { signature: string; responder: Responder } | null = null;

  return {
    async reply(context) {
      const ai = await getActiveAi();
      if (!ai) return noAiReply(context.patient.name);

      const signature = JSON.stringify(ai);
      if (current?.signature !== signature) current = { signature, responder: build(ai) };
      return current.responder.reply(context);
    },
  };
}

export function describeAi(ai: ActiveAi): string {
  return ai.provider === 'claude' ? `Claude (${ai.model}, esforço ${ai.effort})` : `${AI_LABELS[ai.provider]} (${ai.model})`;
}
