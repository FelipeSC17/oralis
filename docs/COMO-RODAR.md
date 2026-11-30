# Oralis — Gestão Odontológica Inteligente

Agenda, atendimento e a assistente de IA Bia para clínicas odontológicas. A clínica de demonstração é a Sorriso Perfeito; o nome da clínica muda em Administração → Clínica.

Plano completo em etapas: [PLANO.md](PLANO.md)

## Como rodar (Windows / PowerShell)

Pré-requisito: Node.js 20 ou superior (`node -v`).

```bash
npm run instalar
npm run db:setup
npm run dev
```

`npm run db:setup` cria o banco (SQLite em `backend/prisma/dev.db`) e coloca dados de exemplo
com consultas na semana atual. Rodar de novo **apaga e recria** os dados de exemplo.

Outros comandos do banco:

- `npm run db:studio` — abre uma tela no navegador para ver e editar as tabelas
- `npm run db:reset` — apaga o banco inteiro e recria do zero

## Administração (http://localhost:3000/admin)

No primeiro acesso, crie a conta do administrador (só é possível uma vez). Depois, com login, dá para editar:
dados da clínica, procedimentos e preços, dentistas, horário de funcionamento, convênios,
a IA da Bia (Gemini ou Claude, modelo e chave) e a própria senha.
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
e use `BIA_PROVIDER=claude` (ou deixe `auto` sem a chave do Gemini).

As chaves são secretas: o arquivo `.env` não vai para o Git; não compartilhe com ninguém.
Formas de pagamento, convênios, endereço e telefone que a Bia informa ficam em `backend/src/config/clinic.ts`.

Teste do tempo real (com o sistema ligado, em outro terminal):

- `npm run simular:bia` — simula a Bia marcando uma consulta; a agenda aberta atualiza sozinha

- Painel: http://localhost:3000
- API: http://localhost:3333/health

Para parar, pressione `Ctrl + C` no terminal. Se o Windows perguntar
"Deseja finalizar o arquivo em lotes (S/N)?", responda `S` e Enter.

## WhatsApp real (Evolution API)

Neste notebook, a Evolution roda no Docker Desktop pela pasta `evolution/`: `docker compose up -d` liga e `docker compose down` desliga. Na primeira vez, `gerar-env.ps1` cria as senhas e `conectar-oralis.ps1` cria a conexão e preenche o `backend/.env`. O Docker Desktop precisa estar aberto.

Sem configuração, o sistema fica em modo simulador. Para ativar em outro lugar:

1. Tenha uma Evolution API v2 rodando e crie uma instância ligada ao número da clínica pelo QR Code.
2. Preencha `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME` e `WEBHOOK_SECRET` em `backend/.env` e reinicie o sistema.
3. Na instância, aponte o webhook para `http://SEU-ENDERECO:3333/webhook/whatsapp?token=<WEBHOOK_SECRET>` com o evento `MESSAGES_UPSERT`. Com a Evolution em Docker no mesmo computador, o endereço é `host.docker.internal`.

A Bia responde **toda** mensagem individual que chegar nesse número (grupos ficam de fora), então use um número só da clínica.

## Cópias de segurança do banco

- O servidor faz uma cópia por dia em `backend/backups/` (`oralis-AAAAMMDDHHMM.db`) e guarda as 14 mais recentes (`BACKUP_KEEP` no `.env`).
- Cópia na hora: dentro de `backend`, rode `npm.cmd run backup`.
- **Para restaurar:** desligue o sistema, copie `backend/prisma/dev.db` para outro lugar (por garantia), copie o backup escolhido por cima de `backend/prisma/dev.db` e ligue o sistema.
- Essas cópias têm dados de pacientes: não as coloque no OneDrive, no e-mail nem no pen drive.

## Testes automáticos

Dentro de `backend`, rode `npm.cmd test`. Os testes criam um banco temporário vazio (nunca usam o banco real) e tentam furar o login e as permissões.

## Pastas

```
SISTEMA/
├─ backend/    API Node.js + Express (webhook WhatsApp, e depois agenda e Bia)
├─ frontend/   Painel Next.js (dashboard, agenda, chat, atendimento, mensagens)
└─ PLANO.md    Etapas do projeto
```
