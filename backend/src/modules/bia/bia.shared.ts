import type { BiaReply, ResponderContext } from '../conversas/responder.js';

/**
 * A IA não respondeu (sem crédito, sobrecarga, limite...). A Bia tenta de novo em silêncio;
 * se continuar sem resposta, não manda nada ao paciente (nunca fala em erro ou instabilidade)
 * e avisa a recepção no painel. A conversa continua com a Bia.
 */
export const FAILED: BiaReply = { text: null, failed: true };

export const REFUSED =
  'Desculpe, não consigo ajudar com esse assunto por aqui. Posso te ajudar com tratamentos, valores ou com a sua consulta? 😊';

/** Quantas vezes a IA pode usar ferramentas antes de responder (evita loops). */
export const MAX_TOOL_ROUNDS = 8;

export type Turn = { role: 'user' | 'assistant'; text: string };

/**
 * Histórico salvo no banco → turnos "usuário/assistente", formato comum a todas as IAs.
 * A recepção fala pela clínica (vira assistente, marcada); mensagens de sistema ficam de fora.
 * Mensagens seguidas do mesmo lado viram um turno só (o paciente costuma mandar várias de uma vez).
 */
export function toTurns(history: ResponderContext['history']): Turn[] {
  const turns: Turn[] = [];
  const push = (role: Turn['role'], text: string) => {
    const last = turns.at(-1);
    if (last?.role === role) last.text += `\n${text}`;
    else turns.push({ role, text });
  };
  for (const m of history) {
    if (m.role === 'paciente') push('user', m.content);
    else if (m.role === 'bia') push('assistant', m.content);
    else if (m.role === 'atendente') push('assistant', `[Mensagem da recepção] ${m.content}`);
    else if (m.role === 'automatica') push('assistant', `[Mensagem automática da clínica] ${m.content}`);
  }
  // As APIs exigem que a conversa comece pelo usuário (a saudação da Bia vem antes).
  if (turns[0]?.role !== 'user') turns.unshift({ role: 'user', text: '[O paciente abriu o chat]' });
  return turns;
}
