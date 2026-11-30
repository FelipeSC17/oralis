# Oralis no ar, de graça

| Peça | Serviço gratuito | Onde |
|---|---|---|
| Servidor 24 h (painel, API, WhatsApp, HTTPS, backup) | Oracle Cloud Always Free | Região São Paulo (ou Vinhedo) |
| Banco de dados | Supabase (plano Free) | Região São Paulo (`sa-east-1`) |
| Endereço com HTTPS | DuckDNS + Let's Encrypt (pelo Caddy) | `SEU-NOME.duckdns.org` |

## O que fica nesta pasta
- `docker-compose.yml`: Caddy (HTTPS), painel, API, Evolution, Redis e backup diário.
- `Caddyfile`: o endereço público. O webhook do WhatsApp não é exposto na internet.
- `backup.sh`: cópia diária do banco (14 guardadas em `backups/`). Restauração testada.
- `criar-instancia.sh`: cria a conexão do WhatsApp com o webhook interno.
- `.env.producao.example` e `.env.evolution.example`: modelos das configurações secretas.

## Testado em 03/11/2026 (no Docker deste notebook, com HTTPS local)
Painel e API por HTTPS, cookie seguro, bloqueio sem login, bloqueio de outro site, webhook escondido da internet, criação da conexão do WhatsApp, QR Code pela tela, registro de atividades, backup e restauração.

## Limites do grátis
- Oracle pode recuperar máquinas paradas; com o Oralis em uso isso é improvável, mas os dados ficam no Supabase de qualquer forma.
- Supabase Free pausa projetos sem uso por 7 dias e não tem backup próprio (por isso o `backup.sh`).
- WhatsApp pela Evolution (Baileys) é conexão não oficial: risco de bloqueio do número.

## Comandos no servidor (dentro de `~/oralis/deploy`)
- Ligar ou atualizar: `docker compose up -d --build`
- Ver a situação: `docker compose ps`
- Ver o log de uma parte: `docker compose logs backend --tail 50`
- Desligar: `docker compose down` (os dados continuam no Supabase e nos volumes)
