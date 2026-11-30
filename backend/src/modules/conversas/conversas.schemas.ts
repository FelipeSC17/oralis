import { z } from 'zod';
import { normalizePhone, sanitizeText } from '../../lib/text.js';
import { CONVERSATION_CHANNELS, MAX_MESSAGE_LENGTH } from './conversas.constants.js';

export const startConversationSchema = z.object({
  name: z
    .string({ error: 'Informe seu nome' })
    .transform((value) => sanitizeText(value, 100) ?? '')
    .refine((value) => value.length >= 2, 'Informe seu nome'),
  phone: z.string({ error: 'Informe seu WhatsApp' }).transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'WhatsApp inválido (use DDD + número)' });
      return z.NEVER;
    }
    return phone;
  }),
});

export const sendMessageSchema = z.object({
  content: z
    .string({ error: 'Digite uma mensagem' })
    .max(MAX_MESSAGE_LENGTH * 2, `Mensagem muito longa (máximo ${MAX_MESSAGE_LENGTH} caracteres)`)
    .transform((value) => sanitizeText(value, MAX_MESSAGE_LENGTH) ?? '')
    .refine((value) => value.length > 0, 'Digite uma mensagem'),
});

export const conversationIdSchema = z.object({ id: z.string().min(1).max(40) });

export const listConversationsSchema = z.object({ canal: z.enum(CONVERSATION_CHANNELS).optional() });

export type StartConversationInput = z.infer<typeof startConversationSchema>;
