import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api';

export const ticketSchema = z.object({
  id: z.string(),
  numero: z.number(),
  codigo: z.string(),
  tipo: z.string(),
  area: z.string(),
  urgencia: z.string(),
  descricao: z.string(),
  contato: z.string().nullable(),
  status: z.string(),
  userName: z.string(),
  role: z.string(),
  createdAt: z.string(),
});

const listSchema = z.object({ clinica: z.string(), chamados: z.array(ticketSchema) });

export type Ticket = z.infer<typeof ticketSchema>;

export const supportApi = {
  list: () => apiGet('/api/suporte', listSchema),
  create: (input: { tipo: string; area: string; urgencia: string; descricao: string; contato?: string; navegador?: string }) =>
    apiSend('POST', '/api/suporte', input, ticketSchema),
};
