import { createApp } from './app.js';
import { env, whatsappConfig } from './config/env.js';
import { logger } from './lib/logger.js';
import { startSessionCleanup } from './modules/auth/auth.service.js';
import { prisma } from './lib/prisma.js';
import { initRealtime } from './lib/realtime.js';
import { createBiaResponder, describeAi } from './modules/bia/index.js';
import { setResponder } from './modules/conversas/conversas.service.js';
import { startSimulatorCleanup } from './modules/conversas/simulador.limpeza.js';
import { startAutomaticMessages, stopAutomaticMessages } from './modules/mensagens/mensagens.service.js';
import { getActiveAi } from './modules/settings/settings.service.js';
import { startWhatsAppBridge } from './modules/whatsapp/whatsapp.bridge.js';

// A Bia confere a cada mensagem qual IA usar (configurada no painel do administrador).
setResponder(createBiaResponder());
startWhatsAppBridge();

const app = createApp();

const server = app.listen(env.PORT, async () => {
  logger.info(`🚀 Servidor rodando na porta ${env.PORT} (${env.NODE_ENV})`);
  logger.info('⚡ Tempo real ativo (Socket.IO)');
  const ai = await getActiveAi().catch(() => null);
  if (ai) {
    logger.info(`🤖 Bia com IA ativa: ${describeAi(ai)}`);
  } else {
    logger.warn('⚠️  Bia sem IA: cadastre a chave em Administração → Inteligência artificial (sem IA, a Bia passa as conversas para a recepção)');
  }
  logger.info(
    whatsappConfig
      ? '📩 Webhook WhatsApp ativo: POST /webhook/whatsapp'
      : '💬 WhatsApp desativado: modo simulador (chat local)',
  );
});

const io = initRealtime(server);
startAutomaticMessages();
startSessionCleanup();
startSimulatorCleanup();

/** Encerra conexões abertas antes de sair (deploys sem perder requisições). */
function shutdown(signal: string): void {
  logger.info({ signal }, 'Encerrando servidor...');
  stopAutomaticMessages();
  io.close();
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Servidor encerrado');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Promise rejeitada sem tratamento');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Exceção não capturada');
  process.exit(1);
});
