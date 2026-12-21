<p align="center">
  <img src="docs/marca/oralis-logo-original.jpg" alt="Oralis" width="140">
</p>

<h1 align="center">Oralis</h1>
<p align="center">Gestão para clínicas odontológicas com uma assistente de IA que conversa com pacientes e marca consultas.</p>

<p align="center">
  <a href="https://github.com/FelipeSC17/oralis/actions/workflows/ci.yml"><img src="https://github.com/FelipeSC17/oralis/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img src="https://img.shields.io/badge/Express-5-000?logo=express">
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma">
  <img src="https://img.shields.io/badge/Socket.IO-tempo%20real-010101?logo=socket.io">
  <img src="https://img.shields.io/badge/IA-Gemini%20%7C%20Claude%20%7C%20OpenAI-8B5CF6">
</p>

<p align="center">
  <img src="docs/telas/atendimento.webp" alt="Conversa em que a Bia responde a paciente e marca a consulta" width="100%">
</p>
<p align="center"><sub>A Bia responde, oferece horários e marca a consulta. Dados de exemplo.</sub></p>

<p align="center">
  <img src="docs/telas/agenda.webp" alt="Agenda da semana com consultas marcadas pela Bia e pela recepção" width="100%">
</p>
<p align="center"><sub>A mesma consulta na agenda: em roxo, o que a Bia marcou; em branco, o que a recepção marcou.</sub></p>

---

## O que ele faz

- **Agenda** da clínica por dentista, com status (confirmada, compareceu, faltou) e atualização em tempo real.
- **Bia, a assistente de IA**: responde pacientes, tira dúvidas sobre procedimentos, preços e convênios e **marca a consulta sozinha** na agenda. O provedor (Gemini, Claude ou OpenAI) e o modelo são escolhidos no painel.
- **Atendimento**: conversas em andamento, com a equipe podendo assumir de onde a IA parou.
- **Administração**: dados da clínica, procedimentos e preços, dentistas, horários, convênios, equipe e perfis de acesso.
- Páginas de **privacidade e termos** e minuta de contrato de tratamento de dados (LGPD).

## Destaques técnicos

- **IA com ferramentas de verdade (tool calling)** — a Bia não só conversa: ela chama funções tipadas e validadas com Zod para consultar horários livres, agendar, remarcar, confirmar e cancelar consultas, ou chamar a recepção. Veja [`bia.tools.ts`](backend/src/modules/bia/bia.tools.ts).
- **Um código, três provedores de IA** — a mesma conversa roda em Gemini, Claude ou OpenAI ([`bia.gemini.ts`](backend/src/modules/bia/bia.gemini.ts), [`bia.claude.ts`](backend/src/modules/bia/bia.claude.ts), [`bia.openai.ts`](backend/src/modules/bia/bia.openai.ts)); o provedor e o modelo são trocados no painel, sem reiniciar.
- **Tempo real** — quando a Bia marca uma consulta, a agenda aberta na recepção atualiza sozinha via Socket.IO.
- **Segurança testada** — permissões por perfil cobertas por testes de integração em [`tests/permissoes.test.ts`](backend/tests/permissoes.test.ts).

## Arquitetura

```
frontend/   Next.js 16 + React 19 + Tailwind CSS 4   (painel)
backend/    Node.js + Express 5 + Prisma + Socket.IO  (API, IA, tempo real)
deploy/     Docker Compose + Caddy (HTTPS) + backup diário
```

- Banco: PostgreSQL, em Docker no desenvolvimento e no Supabase em produção.
- WhatsApp: integração preparada com a Evolution API.

## Segurança

- Senhas com **scrypt** e sal; sessão em cookie `httpOnly` / `SameSite` guardada só como hash.
- Chaves de API da IA **criptografadas no banco (AES-256-GCM)** e mascaradas na tela.
- Toda entrada validada com **Zod** no servidor; sem SQL montado à mão.
- Permissões por perfil (recepção x administrador) conferidas no servidor e cobertas por **41 testes automatizados**.

Auditoria técnica de 03/11/2026, feita antes da migração para PostgreSQL: [`docs/auditoria-2026-11-03.md`](docs/auditoria-2026-11-03.md).

## Rodar localmente

```bash
npm run instalar

# Copie banco-local/.env.example para banco-local/.env e backend/.env.example para backend/.env.
# Escolha uma senha e use a mesma em POSTGRES_PASSWORD e no lugar de SENHA no DATABASE_URL.
docker compose -f banco-local/docker-compose.yml up -d

npm run db:setup   # cria o banco com uma clínica de demonstração
npm run dev        # painel em http://localhost:3000, API em http://localhost:3333
```

Passo a passo completo (inclusive como ligar a IA de graça): [`docs/COMO-RODAR.md`](docs/COMO-RODAR.md).

## Status

Protótipo completo, preparado para teste em clínica. Ainda não está em produção.

---

Desenvolvido por [Felipe Soares Cavalcante](https://github.com/FelipeSC17).
