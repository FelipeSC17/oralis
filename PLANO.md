# Plano do projeto: Oralis + Bia

## Áreas do sistema

| Área | O que é | Onde fica |
|---|---|---|
| **Frontend (painel)** | Dashboard, agenda, chat simulador, atendimento, mensagens, administrador. Next.js + Tailwind + Framer Motion + Lucide | `frontend/` |
| **Backend (API)** | Regras da clínica, agenda, conversas, mensagens automáticas. Node.js + Express + TypeScript | `backend/` |
| **Banco de dados** | Pacientes, procedimentos, preços, horários, consultas, mensagens. PostgreSQL (Docker no desenvolvimento, Supabase em produção) | `backend/prisma/` |
| **Tempo real** | Agenda e painéis atualizam sozinhos. Socket.IO | backend + frontend |
| **IA (Bia)** | Triagem, dúvidas, valores, pagamento; marca, remarca e cancela via "ferramentas". Gemini (gratuito) ou Claude | `backend/src/modules/bia/` |
| **Canal WhatsApp** | Evolution API (webhook já pronto). Até lá, o chat simulador local faz esse papel | `backend/src/modules/whatsapp/` |
| **Segurança e qualidade** | Validação com Zod, Error Boundaries, skeletons, acessibilidade, logs sem segredos | todas |

## Decisões tomadas

- **Um único painel** (Next.js) reúne o dashboard do prompt 1 e as telas do prompt 2 (chat, agenda, mensagens).
- **Chat simulador primeiro, WhatsApp real depois.** A Bia é construída uma vez só; o simulador e o WhatsApp são apenas "canais" que entregam mensagens para ela.
- **WhatsApp opcional no .env:** sem as variáveis da Evolution, o backend sobe em "modo simulador".
- **IA escolhível:** Gemini (plano gratuito, para testes) ou Claude (pago). As ferramentas e regras da agenda são as mesmas nas duas.
- **Novo visual** no estilo da foto de referência (claro, lilás, barra lateral preta em pílula), no lugar do tema escuro.

## Etapas

| # | Etapa | Resultado para testar |
|---|---|---|
| 1 ✅ | **Fundação** — monorepo, painel com sidebar, StatCard, backend conectado | Painel abre, sidebar recolhe, status "Modo simulador" |
| 2 ✅ | **Banco de dados + agenda semanal** — procedimentos, preços, horários, consultas | Agenda da semana com consultas de exemplo |
| 3 ✅ | **Tempo real** — Socket.IO | Agenda muda sozinha sem recarregar a página |
| 4 ✅ | **Chat simulador** — tela do paciente e histórico de conversas | Conversar pelo chat (resposta provisória, sem IA) |
| 5 ✅ | **Bia com IA** — persona, triagem, dúvidas, valores; marcar/remarcar/cancelar | Pedir uma consulta no chat e vê-la surgir na agenda |
| 5.1 ✅ | **Bia com Gemini gratuito** — IA escolhível (Gemini/Claude) | Selo "IA ativa · Gemini" e agendamento pelo chat |
| 6 ✅ | **Novo visual** igual à foto de referência | Todas as telas no estilo claro/lilás |
| 7 ✅ | **Painel do administrador** — login, clínica, procedimentos/preços, dentistas, horários, convênios, pagamentos, IA e chave | Mudar um preço no painel e a Bia já informar o novo valor |
| 8 ✅ | **Mensagens automáticas** — confirmação e lembretes, painel lateral | Ao agendar, a confirmação aparece no painel |
| 9 ✅ | **Dashboard real** — indicadores, funil, conversas recentes | Números do dashboard refletem as conversas |
| 10 ✅ | **Central de atendimento (handoff)** — recepção assume a conversa | Assumir uma conversa e responder no lugar da Bia |
| 10.1 ✅ | **Login e novo visual** — perfis recepção e administrador, telas separadas de simulador e WhatsApp, QR Code | Entrar com cada perfil e ver só o que ele pode |
| 11 ✅ | **WhatsApp real** — Evolution API ligada à Bia (testado com celular em 03/11/2026) | Mensagem no WhatsApp respondida pela Bia |
| 12 | **Produção** — no ar desde 03/11/2026 (Oracle + Supabase + DuckDNS, HTTPS, backup diário). Falta o checklist abaixo | Checklist final |

### Checklist da Etapa 12 (atualizado em 04/11/2026)
- ✅ LGPD: Política de Privacidade (`/privacidade`) e Termos de Uso (`/termos`) públicos, rodapé em todas as telas, aviso de privacidade na 1ª resposta do WhatsApp, Administração → Pacientes (LGPD) para baixar e apagar dados.
- ✅ Segurança final: servidor (só chave SSH, root bloqueado, serviço rpcbind desligado, atualizações automáticas e aplicadas), portas internas fechadas, cabeçalhos de segurança, backup restaurado com sucesso, `npm audit fix` aplicado (o que sobrou exige trocar versão grande: Prisma 7, Zod 4, Next novo — sem risco real hoje, planejar depois).
- ✅ Aviso no topo do painel quando o WhatsApp desconecta.
- ✅ Teste completo: 38 testes automáticos + `backend/scripts/teste-completo.ts` (13 checagens com a IA de verdade, banco local).
- Adiado pelo usuário: dados reais da clínica, chip próprio, IA paga (1 mês no Gemini grátis, depois a clínica assina), troca de senhas.
- Falta: teste com a recepção na clínica e, opcional, aviso externo de queda (UptimeRobot, conta criada pelo usuário).

Regra de trabalho: ao fim de cada etapa, testar e só seguir com **"pode seguir"**.
