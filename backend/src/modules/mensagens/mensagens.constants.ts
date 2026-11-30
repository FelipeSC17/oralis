/** `lembrete_2h` não é mais agendado; continua aqui por causa das mensagens antigas no banco. */
export const OUTBOUND_KINDS = ['confirmacao', 'remarcacao', 'cancelamento', 'lembrete_24h', 'lembrete_12h', 'lembrete_2h', 'falta'] as const;
export type OutboundKind = (typeof OUTBOUND_KINDS)[number];

export const OUTBOUND_STATUSES = ['agendada', 'enviando', 'enviada', 'falhou', 'cancelada'] as const;
export type OutboundStatus = (typeof OUTBOUND_STATUSES)[number];

/**
 * Lembrete antes de cada consulta: a Bia pergunta se o paciente vai comparecer e cuida da resposta
 * (sim = confirma; não = desmarca e pergunta o novo dia e horário). `lembrete_12h` e `lembrete_2h`
 * não são mais agendados; ficam nos tipos por causa das mensagens antigas.
 */
export const REMINDERS: { kind: OutboundKind; hoursBefore: number }[] = [{ kind: 'lembrete_24h', hoursBefore: 24 }];

/** Lembretes nunca saem de madrugada: antes das 8 h vão às 8 h; depois das 21 h, às 20 h. */
export const QUIET_HOURS = { start: 21, end: 8, eveningSend: '20:00', morningSend: '08:00' };

/**
 * Consulta que passou sem a recepção marcar "Compareceu": depois deste tempo do fim,
 * a Bia manda mensagem perguntando se aconteceu algum imprevisto e oferece remarcar.
 */
export const MISSED_AFTER_END_MS = 30 * 60 * 1000;
/** Só olha consultas recentes (o sistema pode ter ficado desligado). */
export const MISSED_LOOKBACK_MS = 6 * 60 * 60 * 1000;
/** De quanto em quanto tempo procura consultas que passaram sem comparecimento. */
export const MISSED_CHECK_INTERVAL_MS = 60_000;

/**
 * Pequena espera antes das mensagens imediatas (confirmação etc.):
 * quando é a Bia quem marca, a resposta dela chega primeiro e a confirmação vem logo depois.
 */
export const IMMEDIATE_DELAY_MS = 8_000;

/** De quanto em quanto tempo o sistema procura mensagens na hora de sair. */
export const DISPATCH_INTERVAL_MS = 5_000;
