import { Router } from 'express';
import { z } from 'zod';
import { getDashboard, PERIODS } from './dashboard.service.js';

const query = z.object({
  dias: z.coerce
    .number()
    .refine((d): d is (typeof PERIODS)[number] => (PERIODS as readonly number[]).includes(d), 'Período inválido (7, 30 ou 90)')
    .default(30),
});

export const dashboardRouter = Router();

dashboardRouter.get('/dashboard', async (req, res) => {
  const { dias } = query.parse(req.query);
  res.json(await getDashboard(dias as (typeof PERIODS)[number]));
});
