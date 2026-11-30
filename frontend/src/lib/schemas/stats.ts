import { z } from 'zod';

export const statSchema = z.object({
  id: z.string(),
  title: z.string().max(60),
  value: z.string().max(20),
  /** Variação em relação ao período anterior; null = sem base para comparar. */
  change: z.number().finite().nullable(),
  /** "percent" = variação relativa (%); "points" = diferença em pontos percentuais (taxas). */
  changeUnit: z.enum(['percent', 'points']).default('percent'),
  hint: z.string().max(80).optional(),
});

export type Stat = z.infer<typeof statSchema>;
