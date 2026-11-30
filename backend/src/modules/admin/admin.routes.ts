import { Router } from 'express';
import { z } from 'zod';
import { whatsappConfig } from '../../config/env.js';
import { evolutionClient } from '../../integrations/evolution/evolution.client.js';
import { AppError } from '../../lib/errors.js';
import { audit, listAudit } from '../auditoria/auditoria.service.js';
import { requireAdmin } from '../auth/auth.middleware.js';
import { newPasswordSchema, staffSchema } from '../auth/auth.routes.js';
import * as auth from '../auth/auth.service.js';
import { clearSimulatorData } from '../conversas/simulador.limpeza.js';
import * as settings from '../settings/settings.service.js';
import {
  aiSchema,
  clinicSchema,
  dentistSchema,
  hoursSchema,
  idParam,
  insuranceSchema,
  procedureSchema,
} from './admin.schemas.js';
import * as admin from './admin.service.js';
import * as lgpd from './lgpd.service.js';

/** Rotas do painel do administrador. Todas exigem login com esse perfil, e toda alteração vai para a auditoria. */
export const adminRouter = Router();
adminRouter.use(requireAdmin);

// Clínica (dados de contato, pagamentos, orientação de emergência)
adminRouter.get('/clinica', async (_req, res) => {
  const s = await settings.getSettings();
  res.json({
    name: s.name,
    address: s.address,
    phone: s.phone,
    whatsapp: s.whatsapp,
    paymentPix: s.paymentPix,
    paymentCards: s.paymentCards,
    paymentOther: s.paymentOther,
    emergencyGuidance: s.emergencyGuidance,
  });
});
adminRouter.put('/clinica', async (req, res) => {
  await settings.updateClinicProfile(clinicSchema.parse(req.body));
  await audit(req, { action: 'clinica.alterada' });
  res.json({ ok: true });
});

// Procedimentos
adminRouter.get('/procedimentos', async (_req, res) => res.json(await admin.listProcedures()));
adminRouter.post('/procedimentos', async (req, res) => {
  const procedure = await admin.createProcedure(procedureSchema.parse(req.body));
  await audit(req, { action: 'procedimento.criado', target: procedure.id, details: { nome: procedure.name, precoCentavos: procedure.priceCents } });
  res.status(201).json(procedure);
});
adminRouter.put('/procedimentos/:id', async (req, res) => {
  const procedure = await admin.updateProcedure(idParam.parse(req.params).id, procedureSchema.parse(req.body));
  await audit(req, {
    action: 'procedimento.alterado',
    target: procedure.id,
    details: { nome: procedure.name, precoCentavos: procedure.priceCents, ativo: procedure.active },
  });
  res.json(procedure);
});

// Dentistas
adminRouter.get('/dentistas', async (_req, res) => res.json(await admin.listDentists()));
adminRouter.post('/dentistas', async (req, res) => {
  const dentist = await admin.createDentist(dentistSchema.parse(req.body));
  await audit(req, { action: 'dentista.criado', target: dentist.id, details: { nome: dentist.name } });
  res.status(201).json(dentist);
});
adminRouter.put('/dentistas/:id', async (req, res) => {
  const dentist = await admin.updateDentist(idParam.parse(req.params).id, dentistSchema.parse(req.body));
  await audit(req, { action: 'dentista.alterado', target: dentist.id, details: { nome: dentist.name, ativo: dentist.active } });
  res.json(dentist);
});

// Horário de funcionamento
adminRouter.get('/horarios', async (_req, res) => res.json(await admin.getHours()));
adminRouter.put('/horarios', async (req, res) => {
  const hours = await admin.updateHours(hoursSchema.parse(req.body));
  await audit(req, { action: 'horarios.alterados' });
  res.json(hours);
});

// Convênios
adminRouter.get('/convenios', async (_req, res) => res.json(await admin.listInsurances()));
adminRouter.post('/convenios', async (req, res) => {
  const insurance = await admin.createInsurance(insuranceSchema.parse(req.body));
  await audit(req, { action: 'convenio.criado', target: insurance.id, details: { nome: insurance.name } });
  res.status(201).json(insurance);
});
adminRouter.put('/convenios/:id', async (req, res) => {
  const insurance = await admin.updateInsurance(idParam.parse(req.params).id, insuranceSchema.parse(req.body));
  await audit(req, { action: 'convenio.alterado', target: insurance.id, details: { nome: insurance.name, ativo: insurance.active } });
  res.json(insurance);
});
adminRouter.delete('/convenios/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await admin.deleteInsurance(id);
  await audit(req, { action: 'convenio.removido', target: id });
  res.json({ ok: true });
});

// Equipe (contas de recepção e de administração)
const staffPasswordSchema = z.object({ password: newPasswordSchema });
adminRouter.get('/equipe', async (_req, res) => res.json(await auth.listStaff()));
adminRouter.post('/equipe', async (req, res) => {
  const user = await auth.createStaff(staffSchema.parse(req.body));
  await audit(req, { action: 'equipe.criada', target: user.email, details: { perfil: user.role } });
  res.status(201).json(user);
});
adminRouter.put('/equipe/:id/senha', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await auth.resetStaffPassword(id, staffPasswordSchema.parse(req.body).password);
  await audit(req, { action: 'equipe.senha-redefinida', target: id });
  res.json({ ok: true });
});
adminRouter.delete('/equipe/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  await auth.deleteStaff(id, req.admin!.id);
  await audit(req, { action: 'equipe.removida', target: id });
  res.json({ ok: true });
});

// WhatsApp da clínica (conexão pelo QR Code)
adminRouter.get('/whatsapp', async (_req, res) => {
  if (!whatsappConfig) return void res.json({ configured: false, state: 'desativado' });
  // Evolution fora do ar não é erro desta tela: ela mostra a situação.
  const state = await evolutionClient.getConnectionState().catch(() => 'indisponivel');
  res.json({ configured: true, state });
});
adminRouter.post('/whatsapp/qrcode', async (req, res) => {
  if (!whatsappConfig) throw new AppError('A Evolution API ainda não foi configurada', 422);
  const result = await evolutionClient.connect();
  await audit(req, { action: 'whatsapp.qrcode-gerado' });
  res.json(result);
});
adminRouter.post('/whatsapp/desconectar', async (req, res) => {
  if (!whatsappConfig) throw new AppError('A Evolution API ainda não foi configurada', 422);
  await evolutionClient.logout();
  await audit(req, { action: 'whatsapp.desconectado' });
  res.json({ configured: true, state: await evolutionClient.getConnectionState().catch(() => 'close') });
});

// LGPD: pedidos de pacientes (ver e apagar os próprios dados)
const searchQuery = z.object({ busca: z.string().trim().min(2, 'Digite pelo menos 2 letras ou 4 números').max(80) });
adminRouter.get('/pacientes', async (req, res) => {
  const { busca } = searchQuery.parse(req.query);
  res.json(await lgpd.searchPatients(busca));
});
adminRouter.get('/pacientes/:id/exportar', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const data = await lgpd.exportPatient(id);
  await audit(req, { action: 'lgpd.dados-exportados', target: id });
  res.setHeader('Content-Disposition', `attachment; filename="dados-paciente-${id}.json"`);
  res.json(data);
});
adminRouter.delete('/pacientes/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const result = await lgpd.erasePatient(id);
  await audit(req, { action: 'lgpd.dados-apagados', target: id, details: result });
  res.json(result);
});

// "Testar a Bia": apaga agora as conversas e consultas de teste
adminRouter.post('/simulador/limpar', async (req, res) => {
  const result = await clearSimulatorData();
  await audit(req, { action: 'simulador.limpo', details: result });
  res.json(result);
});

// Inteligência artificial (chaves só voltam mascaradas, e nunca entram na auditoria)
adminRouter.get('/ia', async (_req, res) => res.json(await settings.getAiSettingsView()));
adminRouter.put('/ia', async (req, res) => {
  const input = aiSchema.parse(req.body);
  await settings.updateAiSettings(input);
  const change = (value: string | null | undefined) => (value === undefined ? 'mantida' : value === null ? 'apagada' : 'trocada');
  await audit(req, {
    action: 'ia.alterada',
    details: {
      provedor: input.provider,
      chaveGemini: change(input.geminiApiKey),
      chaveClaude: change(input.anthropicApiKey),
      chaveGpt: change(input.openaiApiKey),
      chaveGrok: change(input.grokApiKey),
      chaveDeepseek: change(input.deepseekApiKey),
    },
  });
  res.json(await settings.getAiSettingsView());
});

// Registro de auditoria (só leitura: ninguém apaga nem edita pelo painel)
const auditQuery = z.object({
  limite: z.coerce.number().int().min(1).max(500).default(200),
  acao: z.string().regex(/^[a-z.-]{1,40}$/).optional(),
});
adminRouter.get('/auditoria', async (req, res) => {
  const { limite, acao } = auditQuery.parse(req.query);
  res.json(await listAudit(limite, acao));
});
