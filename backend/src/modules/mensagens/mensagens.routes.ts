import { Router } from 'express';
import { z } from 'zod';
import { LIST_FILTERS, listOutbound, outboundSummary } from './mensagens.service.js';

const listQuery = z.object({
  filtro: z.enum(LIST_FILTERS).default('todas'),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export const mensagensRouter = Router();

mensagensRouter.get('/mensagens', async (req, res) => {
  const { filtro, limite } = listQuery.parse(req.query);
  res.json(await listOutbound(filtro, limite));
});

mensagensRouter.get('/mensagens/resumo', async (_req, res) => {
  res.json(await outboundSummary());
});
