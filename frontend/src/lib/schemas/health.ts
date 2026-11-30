import { z } from 'zod';

export const healthSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number(),
  timestamp: z.string(),
  whatsapp: z.enum(['evolution', 'simulador']),
  bia: z.enum(['gemini', 'openai', 'grok', 'deepseek', 'claude', 'provisoria']),
});

export type Health = z.infer<typeof healthSchema>;
export type BiaMode = Health['bia'];

/** Nome da IA para mostrar na tela ("provisoria" = nenhuma chave cadastrada). */
export const AI_NAMES: Record<Exclude<BiaMode, 'provisoria'>, string> = {
  gemini: 'Gemini',
  openai: 'GPT',
  grok: 'Grok',
  deepseek: 'DeepSeek',
  claude: 'Claude',
};
