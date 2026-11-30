import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { routes } from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // IP real atrás de proxy. Confiar em qualquer um deixaria o visitante inventar o IP
  // (X-Forwarded-For) e fugir do freio de tentativas de login.
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  // credentials: true permite o cookie de login do painel (só para as origens liberadas).
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()), credentials: true }));
  // O webhook da Evolution pode trazer mídia; o resto da API só recebe formulários pequenos.
  app.use('/webhook', express.json({ limit: env.BODY_LIMIT }));
  app.use(express.json({ limit: '100kb' }));
  app.use(
    pinoHttp({
      logger,
      // Health check não precisa poluir os logs.
      autoLogging: { ignore: (req) => req.url === '/health' },
      // Uma linha curta por acesso. Mascara o segredo do webhook quando enviado como ?token= na URL.
      serializers: {
        req: (req) => ({ method: req.method, url: req.url?.replace(/([?&]token=)[^&]*/i, '$1[REDACTED]') }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      customSuccessMessage: (req, res, responseTime) => {
        // originalUrl (Express) traz o caminho completo, ex.: /api/agenda
        const url = ('originalUrl' in req && typeof req.originalUrl === 'string' ? req.originalUrl : req.url) ?? '';
        return `${req.method} ${url.replace(/([?&]token=)[^&]*/i, '$1[REDACTED]')} → ${res.statusCode} (${Math.round(responseTime)}ms)`;
      },
    }),
  );

  app.use(routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
