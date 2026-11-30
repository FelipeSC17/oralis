# Odonto CRM — Backend

API Node.js + TypeScript (Express 5) do CRM e Atendimento Automatizado para Clínicas Odontológicas.
A conexão com o WhatsApp é feita pela [Evolution API](https://github.com/EvolutionAPI/evolution-api).

## Estrutura

```
src/
├─ server.ts                     # bootstrap + graceful shutdown
├─ app.ts                        # instância do Express e middlewares globais
├─ config/env.ts                 # validação das variáveis de ambiente (Zod)
├─ lib/                          # logger, erros, cache de deduplicação
├─ middlewares/                  # autenticação do webhook, tratamento de erros
├─ routes/index.ts               # agregador de rotas (+ /health)
├─ integrations/evolution/       # cliente HTTP da Evolution API (enviar mensagens, status)
└─ modules/whatsapp/             # webhook: schemas, parser, service, controller, eventos
```

## Como rodar

```bash
npm install
cp .env.example .env   # preencha as variáveis
npm run dev            # desenvolvimento (hot reload)
npm run build && npm start   # produção
```

## Configurando o webhook na Evolution API

Aponte o webhook da instância para o backend, enviando o segredo pelo query param `token`:

```bash
curl -X POST "$EVOLUTION_API_URL/webhook/set/$EVOLUTION_INSTANCE_NAME" \
  -H "apikey: $EVOLUTION_API_KEY" -H "Content-Type: application/json" \
  -d '{
    "webhook": {
      "enabled": true,
      "url": "https://seu-dominio.com/webhook/whatsapp?token=SEU_WEBHOOK_SECRET",
      "webhookByEvents": false,
      "webhookBase64": false,
      "events": ["MESSAGES_UPSERT", "SEND_MESSAGE", "CONNECTION_UPDATE"]
    }
  }'
```

> Se a Evolution rodar em Docker e o backend na sua máquina, use `http://host.docker.internal:3333/...`.

## Fluxo do webhook

1. `verifyWebhookSecret` compara o segredo em tempo constante (header `x-webhook-secret` ou `?token=`); sem ele, a resposta é `401`.
2. O payload é validado com Zod e a resposta `200` sai na hora, para a Evolution não sofrer timeout.
3. O `whatsapp.service` filtra a instância, ignora grupos/status e descarta mensagens duplicadas.
4. A mensagem normalizada é publicada no barramento `whatsappEvents`:
   - `message:received` → mensagem do paciente (entrada para a IA e o CRM)
   - `message:sent` → mensagem enviada pela clínica/IA
   - `connection:update` → status do WhatsApp (indicador da sidebar do dashboard)

Os próximos módulos se inscrevem nesses eventos sem tocar no webhook:

```ts
import { whatsappEvents } from './modules/whatsapp/whatsapp.events.js';

whatsappEvents.on('message:received', async (msg) => {
  // salvar lead, acionar IA, notificar o chat ao vivo...
});
```

## Próximos passos para produção

- Persistência (PostgreSQL + Prisma) de leads e mensagens.
- Fila (BullMQ/Redis) para processar mensagens com retry; trocar o `TtlCache` por Redis quando houver mais de uma réplica.
- Rate limiting na rota pública e HTTPS no proxy reverso.
