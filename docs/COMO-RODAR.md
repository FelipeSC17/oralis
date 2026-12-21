# Oralis — Gestão Odontológica Inteligente

Agenda, atendimento e a assistente de IA Bia para clínicas odontológicas. A clínica de demonstração é a Sorriso Perfeito; o nome da clínica muda em Administração → Clínica.

Plano completo em etapas: [PLANO.md](../PLANO.md)

## Como rodar (Windows / PowerShell)

Pré-requisitos: Node.js 20 ou superior (`node -v`) e Docker Desktop aberto.

1. Instale as dependências e crie os arquivos de configuração:

   ```powershell
   npm run instalar
   Copy-Item banco-local/.env.example banco-local/.env
   Copy-Item backend/.env.example backend/.env
   ```

2. Escolha uma senha só com letras e números. Coloque a mesma nos dois arquivos:
   - `banco-local/.env`, em `POSTGRES_PASSWORD=`
   - `backend/.env`, no lugar de `SENHA` em `DATABASE_URL`

3. Ligue o banco, crie os dados de exemplo e abra o sistema:

   ```powershell
   docker compose -f banco-local/docker-compose.yml up -d
   npm run db:setup
   npm run dev
   ```

O banco é PostgreSQL. `npm run db:setup` cria as tabelas e coloca dados de exemplo
com consultas na semana atual. Rodar de novo **apaga e recria** os dados de exemplo.

Outros comandos do banco:

- `npm run db:studio` — abre uma tela no navegador para ver e editar as tabelas
- `npm run db:reset` — apaga o banco inteiro e recria do zero

## Administração (http://localhost:3000/admin)

No primeiro acesso, crie a conta do administrador (só é possível uma vez). Depois, com login, dá para editar:
dados da clínica, procedimentos e preços, dentistas, horário de funcionamento, convênios,
a IA da Bia (provedor, modelo e chave) e a própria senha.
Tudo vale na hora — a Bia usa as informações novas já na próxima mensagem.

Segurança: senha criptografada (scrypt), login por cookie protegido (expira em 12 h),
chaves de API criptografadas no banco com o `APP_SECRET` (gerado sozinho no `backend/.env` — não apague).

## Ligar a IA da Bia

O jeito mais fácil é pela Administração → **Inteligência artificial**. Também funciona pelo `.env` (abaixo).

**Opção gratuita — Google Gemini (recomendada para testes):**

1. Acesse https://aistudio.google.com/apikey com uma conta Google e clique em **Create API key**.
2. Abra `backend/.env` e cole a chave depois de `GEMINI_API_KEY=` (sem espaços, sem aspas). Salve.
3. Reinicie o sistema (`Ctrl + C`, responda `S`, depois `npm run dev`).
4. No chat, o selo muda para **IA ativa · Gemini**.

O plano gratuito tem limite de mensagens por minuto/dia e o Google pode usar as conversas
para melhorar os produtos dele — antes de atender pacientes reais, use um plano pago.

**Opção paga — Claude:** cole a chave de https://platform.claude.com em `ANTHROPIC_API_KEY=`
e escolha o provedor em Administração → **Inteligência artificial**.

As chaves são secretas: o arquivo `.env` não vai para o Git; não compartilhe com ninguém.
Formas de pagamento, convênios, endereço e telefone que a Bia informa são editados na Administração.

Teste do tempo real (com o sistema ligado, em outro terminal):

- `npm run simular:bia` — simula a Bia marcando uma consulta; a agenda aberta atualiza sozinha

- Painel: http://localhost:3000
- API: http://localhost:3333/health

Para parar, pressione `Ctrl + C` no terminal. Se o Windows perguntar
"Deseja finalizar o arquivo em lotes (S/N)?", responda `S` e Enter.

## WhatsApp real (Evolution API)

Sem configuração, o sistema fica em modo simulador. Para ativar:

1. Tenha uma Evolution API v2 rodando e crie uma instância ligada ao número da clínica pelo QR Code.
2. Preencha `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME` e `WEBHOOK_SECRET` em `backend/.env` e reinicie o sistema.
3. Na instância, aponte o webhook para `http://SEU-ENDERECO:3333/webhook/whatsapp?token=<WEBHOOK_SECRET>` com o evento `MESSAGES_UPSERT`. Com a Evolution em Docker no mesmo computador, o endereço é `host.docker.internal`.

A Bia responde **toda** mensagem individual que chegar nesse número (grupos ficam de fora), então use um número só da clínica.

## Cópias de segurança do banco

- No servidor, `deploy/backup.sh` faz uma cópia por dia com `pg_dump` e guarda as 14 mais recentes em `backups/`.
- **Para restaurar:** `pg_restore --clean --if-exists --no-owner -d "<url do banco>" backups/<arquivo>.dump`. Esse comando substitui os dados atuais.
- No banco local, as cópias não são automáticas.
- Essas cópias têm dados de pacientes: não as coloque no OneDrive, no e-mail nem no pen drive.

## Testes automáticos

Dentro de `backend`, rode `npm.cmd test`. Os testes criam um banco temporário vazio (nunca usam o banco real) e tentam furar o login e as permissões.

## Pastas

```
oralis/
├─ backend/      API Node.js + Express (agenda, Bia, WhatsApp)
├─ frontend/     Painel Next.js (dashboard, agenda, chat, atendimento, mensagens)
├─ banco-local/  PostgreSQL em Docker para desenvolvimento
├─ deploy/       Publicação no servidor, HTTPS e backup
└─ PLANO.md      Etapas do projeto
```
