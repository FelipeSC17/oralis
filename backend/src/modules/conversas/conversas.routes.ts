import { Router } from 'express';
import { rateLimit } from '../../lib/rate-limit.js';
import { requireAdmin } from '../auth/auth.middleware.js';
import * as controller from './conversas.controller.js';

export const conversasRouter = Router();

// Cada mensagem no simulador gasta a IA: no máximo 30 por minuto por IP.
const messageLimit = rateLimit({ windowMs: 60_000, max: 30, message: 'Muitas mensagens seguidas. Aguarde um minuto.' });

conversasRouter.get('/conversas', controller.listConversations);
// Simulador ("Testar a Bia"): só o administrador cria conversas de teste e fala como paciente.
conversasRouter.post('/conversas', requireAdmin, messageLimit, controller.startConversation);
conversasRouter.get('/conversas/:id', controller.getConversation);
conversasRouter.post('/conversas/:id/mensagens', requireAdmin, messageLimit, controller.sendMessage);
conversasRouter.post('/conversas/:id/respostas', messageLimit, controller.sendAttendantMessage);
conversasRouter.post('/conversas/:id/assumir', controller.changeStatus('assumir'));
conversasRouter.post('/conversas/:id/devolver', controller.changeStatus('devolver'));
conversasRouter.post('/conversas/:id/encerrar', controller.changeStatus('encerrar'));
