import type { MessageRole } from './conversas.constants.js';

export interface ResponderContext {
  conversationId: string;
  patient: { id: string; name: string; phone: string };
  /** Mensagens anteriores, da mais antiga para a mais nova (a última é a do paciente). */
  history: { role: MessageRole; content: string }[];
  /** Conversa do simulador: o que a Bia marcar vira consulta de teste. */
  test?: boolean;
  /** O paciente pediu para falar com uma pessoa: depois da resposta, a recepção assume. */
  requestHandoff?: (reason?: string) => void;
}

/**
 * Resposta da Bia: o texto, ou `failed` quando a IA não respondeu (a Bia tenta de novo em silêncio
 * e, se não der, não manda nada ao paciente: só avisa a recepção no painel).
 * A conversa só passa para a recepção se o paciente pedir ou se a recepção clicar em "Assumir".
 */
export type BiaReply = string | { text: null; failed: true };

/** "Cérebro" que responde ao paciente (a IA escolhida no painel). */
export interface Responder {
  reply(context: ResponderContext): Promise<BiaReply>;
}

export const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

/** Sem IA cadastrada: uma resposta natural (uma vez só); a recepção vê a conversa e responde. */
export function noAiReply(patientName: string): string {
  return `Oi, ${firstName(patientName)}! Recebi sua mensagem, já te respondo 😊`;
}

/** Usado antes de a Bia ser ligada (e nos testes). */
export const provisionalResponder: Responder = {
  async reply({ patient }) {
    return noAiReply(patient.name);
  },
};

export function greeting(name: string, clinicName: string): string {
  return `Oi, ${firstName(name)}! Aqui é a Bia, da ${clinicName} 😊 Como posso te ajudar?`;
}
