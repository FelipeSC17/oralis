import { Router } from 'express';
import { whatsappConfig } from '../config/env.js';
import { evolutionClient } from '../integrations/evolution/evolution.client.js';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { agendaRouter } from '../modules/agenda/agenda.routes.js';
import { rateLimit } from '../lib/rate-limit.js';
import { verifyOrigin } from '../middlewares/verify-origin.js';
import { requireStaff } from '../modules/auth/auth.middleware.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { conversasRouter } from '../modules/conversas/conversas.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { mensagensRouter } from '../modules/mensagens/mensagens.routes.js';
import { getActiveAi, getClinicProfile } from '../modules/settings/settings.service.js';
import { suporteRouter } from '../modules/suporte/suporte.routes.js';
import { whatsappWebhookRouter } from '../modules/whatsapp/whatsapp.routes.js';

export const routes = Router();

routes.get('/health', async (_req, res) => {
  const ai = await getActiveAi().catch(() => null);
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    // "simulador" = sem WhatsApp real; as conversas acontecem pelo chat local.
    whatsapp: whatsappConfig ? 'evolution' : 'simulador',
    // Qual IA responde como Bia; "provisoria" = nenhuma chave configurada.
    bia: ai?.provider ?? 'provisoria',
  });
});

// Freio geral contra robôs e abuso: 300 pedidos por minuto por IP (o painel usa bem menos).
routes.use('/api', rateLimit({ windowMs: 60_000, max: 300, message: 'Muitas requisições. Aguarde um minuto.' }));
routes.use('/api', verifyOrigin);

// Público (páginas de privacidade e termos): só o que a clínica já divulga — nome e contatos.
routes.get('/api/publico/clinica', async (_req, res) => {
  const c = await getClinicProfile();
  res.json({ name: c.name, address: c.address, phone: c.phone, whatsapp: c.whatsapp });
});

routes.use('/api', authRouter);
routes.use('/api/admin', adminRouter);
// Daqui para baixo, qualquer pessoa logada da equipe (recepção ou administrador).
routes.use('/api', requireStaff);
// Situação do WhatsApp para o aviso no topo do painel (recepção e administrador).
routes.get('/api/whatsapp/situacao', async (_req, res) => {
  if (!whatsappConfig) return void res.json({ configured: false, state: 'desativado' });
  const state = await evolutionClient.getConnectionState().catch(() => 'indisponivel');
  res.json({ configured: true, state });
});
routes.use('/api', agendaRouter);
routes.use('/api', conversasRouter);
routes.use('/api', mensagensRouter);
routes.use('/api', dashboardRouter);
routes.use('/api', suporteRouter);

// O webhook só existe quando a Evolution API está configurada no .env.
if (whatsappConfig) {
  routes.use('/webhook/whatsapp', rateLimit({ windowMs: 60_000, max: 600, message: 'Muitas requisições' }), whatsappWebhookRouter);
}
