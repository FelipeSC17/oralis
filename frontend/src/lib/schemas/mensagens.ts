import { z } from 'zod';

export const outboundKindSchema = z.enum(['confirmacao', 'remarcacao', 'cancelamento', 'lembrete_24h', 'lembrete_12h', 'lembrete_2h', 'falta']);
export const outboundStatusSchema = z.enum(['agendada', 'enviando', 'enviada', 'falhou', 'cancelada']);

export const outboundSchema = z.object({
  id: z.string(),
  kind: outboundKindSchema,
  status: outboundStatusSchema,
  channel: z.string(),
  content: z.string(),
  scheduledFor: z.string(),
  sentAt: z.string().nullable(),
  error: z.string().nullable(),
  patient: z.object({ id: z.string(), name: z.string() }),
  appointment: z
    .object({ id: z.string(), date: z.string(), start: z.string(), procedure: z.string() })
    .nullable(),
});

export const outboundSummarySchema = z.object({
  sentToday: z.number().int(),
  scheduled: z.number().int(),
  failed: z.number().int(),
});

export const OUTBOUND_FILTERS = ['todas', 'enviadas', 'agendadas', 'canceladas', 'falhas'] as const;
export type OutboundFilter = (typeof OUTBOUND_FILTERS)[number];

export type Outbound = z.infer<typeof outboundSchema>;
export type OutboundKind = z.infer<typeof outboundKindSchema>;
export type OutboundSummary = z.infer<typeof outboundSummarySchema>;
