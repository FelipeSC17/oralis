/** Suporte do Oralis: chamados (OS) enviados ao WhatsApp do responsável pelo sistema. */

/** WhatsApp do suporte: (38) 98847-4341, com o 55 do Brasil. */
export const SUPPORT_WHATSAPP = '5538988474341';
export const SUPPORT_WHATSAPP_LABEL = '(38) 98847-4341';

export const TICKET_TYPES = [
  { id: 'erro', label: 'Algo deu erro', hint: 'Uma tela não abre, um botão não funciona...' },
  { id: 'duvida', label: 'Tenho uma dúvida', hint: 'Não sei como fazer alguma coisa' },
  { id: 'sugestao', label: 'Sugestão de melhoria', hint: 'Uma ideia para o Oralis ficar melhor' },
  { id: 'outro', label: 'Outro assunto', hint: 'Financeiro, acesso, treinamento...' },
] as const;

export const TICKET_URGENCIES = [
  { id: 'baixa', label: 'Pode esperar', hint: 'Não atrapalha o trabalho' },
  { id: 'media', label: 'Atrapalha', hint: 'Dá para trabalhar, mas com dificuldade' },
  { id: 'alta', label: 'Parou tudo', hint: 'Não dá para atender os pacientes' },
] as const;

export const TICKET_AREAS = [
  'Visão geral',
  'Agenda',
  'Conversas WhatsApp',
  'Simulador de paciente',
  'Mensagens enviadas',
  'Administração',
  'WhatsApp da clínica (QR Code)',
  'Bia (inteligência artificial)',
  'Login e acesso',
  'Outra tela',
] as const;

export type TicketType = (typeof TICKET_TYPES)[number]['id'];
export type TicketUrgency = (typeof TICKET_URGENCIES)[number]['id'];

const typeLabel = (id: string) => TICKET_TYPES.find((t) => t.id === id)?.label ?? id;
const urgencyLabel = (id: string) => {
  const u = TICKET_URGENCIES.find((x) => x.id === id);
  return u ? `${u.label} (${u.hint.toLowerCase()})` : id;
};

/** "Chrome no Windows", "Safari no iPhone"... só para o suporte saber onde testar. */
export function describeBrowser(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const system = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'outro sistema';
  return `${browser} no ${system}`;
}

interface TicketMessage {
  codigo: string;
  clinica: string;
  userName: string;
  role: string;
  tipo: string;
  area: string;
  urgencia: string;
  descricao: string;
  contato: string | null;
  createdAt: string;
  navegador?: string;
}

/** Mensagem completa da OS, no formato do WhatsApp (*negrito*). */
export function buildTicketMessage(t: TicketMessage): string {
  const quando = new Date(t.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
  return [
    `*Chamado de suporte Oralis — ${t.codigo}*`,
    '',
    `*Clínica:* ${t.clinica}`,
    `*Aberto por:* ${t.userName} (${t.role === 'administrador' ? 'Administração' : 'Recepção'})`,
    `*Tipo:* ${typeLabel(t.tipo)}`,
    `*Onde:* ${t.area}`,
    `*Urgência:* ${urgencyLabel(t.urgencia)}`,
    `*Data:* ${quando}`,
    '',
    '*O que aconteceu:*',
    t.descricao,
    ...(t.contato ? ['', `*Contato para retorno:* ${t.contato}`] : []),
    ...(t.navegador ? ['', `_${t.navegador}_`] : []),
  ].join('\n');
}

export const whatsappLink = (text: string) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`;
