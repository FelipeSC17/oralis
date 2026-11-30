# Auditoria técnica do Oralis: 03/11/2026

## A. Diagnóstico inicial

### Como o sistema é hoje (comprovado pelo código)
| Parte | Tecnologia |
|---|---|
| Painel | Next.js 15.5, React 19, Tailwind 4, Zod 3 |
| API | Node 26, Express 5, Socket.IO 4, Zod 3, pino |
| Banco | **SQLite local via Prisma 6** (`backend/prisma/dev.db`). **Não há Supabase, RLS, Storage nem Edge Functions ainda.** |
| IA | Gemini (plano gratuito) ou Claude, escolhido em Administração → IA |
| WhatsApp | Evolution API (código pronto, ainda não ligado de verdade) |
| Clínicas | **Uma só.** Não existe `tenant_id`. |

### O que já estava bom
- Senhas com scrypt e sal; chaves de IA criptografadas (AES-256-GCM) e mascaradas na tela.
- Cookie de login `httpOnly`, `SameSite=Lax`, `secure` em produção; sessão de 12 h guardada só como hash.
- Todas as rotas validam a entrada com Zod no servidor; nenhuma consulta SQL montada à mão (sem SQL injection).
- React escapa todo texto (nenhum `dangerouslySetInnerHTML`): sem XSS armazenado nas mensagens.
- Perfis recepção/administrador conferidos no servidor; recepção não acessa preços, equipe, IA nem QR Code.
- As ferramentas da Bia só agem sobre as consultas do paciente da conversa (não dá para a IA mexer na consulta de outro paciente).
- Webhook do WhatsApp com segredo comparado em tempo constante e proteção contra mensagem duplicada.
- Nenhum segredo no painel (o único `NEXT_PUBLIC_` é o endereço da API).

### Problemas encontrados
| # | Gravidade | Problema |
|---|---|---|
| 1 | **Crítico (LGPD)** | O Gemini **gratuito** proíbe enviar dados pessoais ou sensíveis: o Google usa o conteúdo para melhorar produtos e pessoas podem ler. A Bia recebe nome, telefone e queixas de saúde. |
| 2 | Alto | `trust proxy` aceitava qualquer `X-Forwarded-For`: dava para inventar o IP e **burlar o freio de tentativas de senha**. |
| 3 | Alto | Sem backup automático do banco. |
| 4 | Alto | Dois laços de inicialização podiam rodar juntos e derrubar o sistema a cada ~40 s (aconteceu nesta auditoria). |
| 5 | Médio | Freio de tentativas só no login e só por IP; nenhum freio geral nem no envio de mensagens (que gasta a IA). |
| 6 | Médio | Corpo de requisição de até 10 MB em toda a API (abre espaço para travar o servidor; agrava o alerta do Zod 3). |
| 7 | Médio | Sem registro de auditoria (quem fez o quê). |
| 8 | Médio | Painel sem cabeçalhos de segurança (CSP, proteção contra ser embutido em outro site). |
| 9 | Médio | Sem verificação de origem nas ações (CSRF): dependia só do `SameSite`. |
| 10 | Baixo | Logins vencidos só eram apagados quando alguém tentava usá-los. |
| 11 | Baixo | Telefone completo dos pacientes no log do WhatsApp. |
| 12 | Baixo | Tela "WhatsApp da clínica" dava erro 500 com a Evolution fora do ar (achado pelos testes). |
| 13 | Baixo | Nenhum teste automatizado; nenhum linter configurado. |

### Dependências com alerta (`npm audit`)
| Pacote | Risco real no Oralis | Decisão |
|---|---|---|
| `zod` < 4.6.6 (alto): memória ao validar coleções enormes | Reduzido: o corpo da API agora tem limite de 100 KB e os campos têm tamanho máximo. | Atualizar para o Zod 4 numa etapa própria (muda a sintaxe em vários arquivos). |
| `postcss` (via Next 15) | Só afeta o build com CSS de terceiros; o Oralis só compila o próprio CSS. | Atualizar para o Next 16 numa etapa própria (mudança grande). |
| `deepmerge-ts` (via Prisma 6) | Só na ferramenta de linha de comando do Prisma, não no servidor. | Atualizar junto com a ida para o Supabase. |

Não rodei `npm audit fix --force`: ele troca versões grandes e quebraria o sistema.

### Funcionalidades pedidas que não existem
Não existem no Oralis e não foram simuladas: **cadastro/tela de Pacientes, prontuário/dados clínicos, Financeiro (receitas, despesas, pagamentos), Relatórios avançados, upload de arquivos, recuperação de senha por e-mail, desativação de usuário (só remoção), super administrador e várias clínicas.**

### Dados fictícios
O banco tem **dados de exemplo** (pacientes, consultas e conversas da demonstração). O dashboard é calculado de verdade, mas em cima deles. Antes de usar com pacientes reais, é preciso começar com o banco limpo (decisão sua, porque apaga dados).

## B. Correções realizadas

| Correção | Arquivos |
|---|---|
| IP real só de proxy na própria máquina (`TRUST_PROXY`, padrão `loopback`) | `backend/src/app.ts`, `config/env.ts` |
| Freio geral (300/min por IP), de mensagens (30/min) e de login (10 por IP **e** 10 por e-mail a cada 15 min) | `lib/rate-limit.ts`, `routes/index.ts`, `conversas.routes.ts`, `auth.routes.ts` |
| Limite de 100 KB no corpo da API (webhook mantém o seu) | `app.ts` |
| Bloqueio de ações vindas de outro site (verificação de `Origin`) | `middlewares/verify-origin.ts` |
| Registro de auditoria: login (sucesso/falha), saída, acesso negado, equipe, senhas, preços, dentistas, horários, convênios, IA (sem a chave), QR Code, consultas e conversas | nova tabela `audit_logs` (migração `20261103120000_registro_de_auditoria`, só acrescenta), `modules/auditoria/`, rotas |
| Tela "Registro de atividades" (só administrador, só leitura) | `frontend/src/components/admin/AuditSection.tsx` |
| Backup automático diário do banco, 14 cópias, consistente com o sistema ligado | `lib/backup.ts`, `scripts/backup.ts` (`npm.cmd run backup`) |
| Limpeza de logins vencidos de hora em hora | `auth.service.ts` |
| Telefone mascarado nos logs do WhatsApp | `whatsapp.service.ts` |
| Evolution fora do ar vira mensagem clara (503), não erro interno | `evolution.client.ts`, `admin.routes.ts` |
| Cabeçalhos de segurança no painel (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) | `frontend/next.config.ts` |
| Aviso de que o Gemini grátis é só para testes | `AiSection.tsx` |
| Laço de inicialização com trava de cópia única e log da queda anterior guardado | `scripts/iniciar-sistema.ps1` |
| 24 testes automáticos (5 de regras, 19 de segurança da API num banco temporário) | `backend/tests/` (`npm.cmd test`) |

### Verificações executadas
| Verificação | Resultado |
|---|---|
| TypeScript (painel e servidor) | Sem erros |
| Build de produção do painel | Passou |
| Build de produção do servidor | Passou |
| Testes automáticos | **24 de 24 passaram** |
| Linter | **Não executado**: o projeto não tem ESLint configurado |
| Console do navegador | Sem bloqueios da nova política de segurança; tempo real conectado |
| `npm audit` | 3 alertas restantes (tabela acima) |

## C. Pendências
| Pendência | Depende de |
|---|---|
| IA paga (Gemini com faturamento ativo, ou Claude) antes de pacientes reais | Você ativar o faturamento e me passar a chave pelo painel |
| Banco limpo para o teste na clínica | Sua autorização (apaga os dados de exemplo) |
| Várias clínicas com isolamento (`tenant_id`) e super administrador | Etapa própria, junto com a ida para o Supabase |
| Supabase/PostgreSQL, RLS e backup do provedor | Criar o projeto no Supabase (região São Paulo) e me passar a conexão |
| Hospedagem com HTTPS | Etapa 12 (Cloudflare Tunnel ou Oracle) |
| Recuperação de senha por e-mail | Um serviço de e-mail (ex.: Resend, plano grátis) |
| Documentos legais e registro de aceite | Dados da sua empresa (razão social, CNPJ, endereço, contato do encarregado) e **revisão por advogado de proteção de dados** |
| Telas de Pacientes, Financeiro e Relatórios | Decisão de produto: não existem hoje |
| Zod 4, Next 16 e Prisma 7 | Etapa própria de atualização |
| ESLint | Configurar numa próxima rodada |

### Questões jurídicas para advogado
- Base legal para dados de saúde na triagem pela Bia (tutela da saúde, art. 11, II, "f", ou consentimento específico).
- Papel de cada um: a clínica é a controladora; o Oralis é o operador. Isso exige contrato e DPA.
- Suboperadores: Google/Anthropic (IA), Evolution/WhatsApp, Supabase, hospedagem. A transferência internacional de dados (IA) precisa constar no aviso de privacidade.
- Prazo de guarda de prontuário e conversas (normas do CFO e do CFM) e o que pode ser apagado a pedido do titular.

## D. Checklist de produção
| Item | Situação |
|---|---|
| Segurança: senhas, sessão, cookies, validação | CONCLUÍDO |
| Segurança: freio de abuso, CSRF, cabeçalhos | CONCLUÍDO |
| Segurança: dependências atualizadas | PENDENTE |
| LGPD: IA sem uso dos dados para treino | **BLOQUEADO** (precisa de plano pago) |
| LGPD: direitos do titular, retenção, incidentes | PENDENTE |
| Termos legais e aceite versionado | PENDENTE (depende de dados da empresa e de advogado) |
| Autenticação: login, saída, expiração, troca de senha | CONCLUÍDO |
| Autenticação: recuperação por e-mail | PENDENTE |
| Autorização por perfil (recepção e administrador) | CONCLUÍDO (testado) |
| Isolamento multi-clínica | NÃO APLICÁVEL hoje (uma clínica); PENDENTE para vender a várias |
| Banco: integridade, transações da agenda | CONCLUÍDO no SQLite; revisar no PostgreSQL |
| Banco: Supabase e RLS | PENDENTE |
| Integrações: webhook, duplicidade, timeout, falhas | CONCLUÍDO (falta o teste com o WhatsApp real) |
| Backup automático | CONCLUÍDO (local). Teste de restauração: PENDENTE |
| Desempenho: listas com limite | CONCLUÍDO para uma clínica |
| Responsividade | CONCLUÍDO nas telas atuais |
| Testes automatizados | CONCLUÍDO (24); faltam testes de tela |
| Monitoramento: auditoria | CONCLUÍDO |
| Monitoramento: alertas de falha | PENDENTE |
| Hospedagem com HTTPS | PENDENTE (Etapa 12) |

## E. Avaliação final
**O Oralis ainda não está pronto para produção nem para venda a várias clínicas.**

O isolamento entre clínicas não existe, porque o sistema é de uma clínica só. A IA gratuita não pode receber dados de pacientes, e não há hospedagem com HTTPS. Para a **semana de teste numa clínica**, os bloqueios são três: IA paga, banco limpo e HTTPS.
