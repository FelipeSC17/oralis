import { z } from 'zod';
import { sanitizeText } from '../../lib/text.js';
import { AI_PROVIDERS, CLAUDE_EFFORTS } from '../settings/settings.service.js';

const text = (field: string, min: number, max: number) =>
  z
    .string({ error: `Informe ${field}` })
    .transform((v) => sanitizeText(v, max) ?? '')
    .refine((v) => v.length >= min, min > 0 ? `Informe ${field}` : 'Valor inválido');

const time = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, 'Use horários cheios ou meia hora (ex.: 08:00, 12:30)');

export const DENTIST_COLORS = ['sky', 'emerald', 'amber', 'violet', 'rose'] as const;

export const idParam = z.object({ id: z.string().min(1).max(40) });

export const clinicSchema = z.object({
  name: text('o nome da clínica', 2, 80),
  address: text('o endereço', 5, 200),
  phone: text('o telefone', 8, 30),
  whatsapp: text('o WhatsApp', 8, 30),
  paymentPix: text('a condição do Pix', 0, 200),
  paymentCards: text('a condição dos cartões', 0, 200),
  paymentOther: text('outras formas de pagamento', 0, 200),
  emergencyGuidance: text('a orientação de emergência', 10, 600),
});

export const procedureSchema = z.object({
  name: text('o nome do procedimento', 2, 80),
  description: text('a descrição', 5, 400),
  durationMinutes: z
    .number({ error: 'Informe a duração' })
    .int()
    .min(30, 'Duração mínima de 30 minutos')
    .max(480, 'Duração máxima de 8 horas')
    .refine((v) => v % 30 === 0, 'A duração deve ser em blocos de 30 minutos'),
  priceCents: z
    .number({ error: 'Informe o preço' })
    .int()
    .min(0, 'O preço não pode ser negativo')
    .max(100_000_00, 'Preço muito alto'),
  priceFrom: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const dentistSchema = z.object({
  name: text('o nome', 2, 80),
  specialty: text('a especialidade', 2, 80),
  color: z.enum(DENTIST_COLORS, { error: 'Escolha uma cor' }),
  active: z.boolean().default(true),
});

export const hoursSchema = z
  .array(
    z
      .object({
        weekday: z.number().int().min(0).max(6),
        open: z.boolean(),
        opensAt: time,
        closesAt: time,
        breakStart: time.nullable(),
        breakEnd: time.nullable(),
      })
      .superRefine((d, ctx) => {
        if (!d.open) return;
        if (d.opensAt >= d.closesAt) ctx.addIssue({ code: 'custom', message: 'O horário de fechar deve ser depois do de abrir' });
        if (Boolean(d.breakStart) !== Boolean(d.breakEnd)) {
          ctx.addIssue({ code: 'custom', message: 'Informe o início e o fim do intervalo (ou nenhum)' });
        } else if (d.breakStart && d.breakEnd) {
          if (d.breakStart >= d.breakEnd || d.breakStart <= d.opensAt || d.breakEnd >= d.closesAt) {
            ctx.addIssue({ code: 'custom', message: 'O intervalo deve ficar dentro do horário de funcionamento' });
          }
        }
      }),
  )
  .length(7, 'Envie os 7 dias da semana');

export const insuranceSchema = z.object({
  name: text('o nome do convênio', 2, 80),
  active: z.boolean().default(true),
});

/** Chave nova (texto), `null` para apagar, ou ausente para manter a atual. */
const apiKey = z
  .string()
  .trim()
  .min(20, 'Chave de API muito curta — confira se copiou inteira')
  .max(300)
  .regex(/^[\w\-.]+$/, 'A chave contém caracteres inválidos (espaços ou aspas?)')
  .nullable()
  .optional();

const modelName = z.string().trim().min(3).max(80).regex(/^[\w\-.]+$/, 'Nome de modelo inválido');

export const aiSchema = z.object({
  provider: z.enum(AI_PROVIDERS),
  geminiModel: modelName,
  claudeModel: modelName,
  claudeEffort: z.enum(CLAUDE_EFFORTS),
  openaiModel: modelName,
  grokModel: modelName,
  deepseekModel: modelName,
  geminiApiKey: apiKey,
  anthropicApiKey: apiKey,
  openaiApiKey: apiKey,
  grokApiKey: apiKey,
  deepseekApiKey: apiKey,
});
