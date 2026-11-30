#!/bin/sh
# Cria a conexão "oralis-clinica" na Evolution, com o webhook apontando para o Oralis por dentro do Docker.
# Roda dentro do container do servidor (as chaves não saem de lá): sh criar-instancia.sh
cd "$(dirname "$0")"
docker compose exec -T backend node --input-type=module -e '
const key = process.env.EVOLUTION_API_KEY;
const name = process.env.EVOLUTION_INSTANCE_NAME;
const headers = { apikey: key, "Content-Type": "application/json" };
const list = await fetch("http://evolution:8080/instance/fetchInstances", { headers }).then((r) => r.json());
if (list.some((i) => i.name === name)) { console.log("A conexão " + name + " já existe."); process.exit(0); }
const body = {
  instanceName: name,
  integration: "WHATSAPP-BAILEYS",
  qrcode: false,
  groupsIgnore: true,
  webhook: {
    enabled: true,
    url: "http://backend:3333/webhook/whatsapp?token=" + process.env.WEBHOOK_SECRET,
    byEvents: false,
    base64: false,
    events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
  },
};
const res = await fetch("http://evolution:8080/instance/create", { method: "POST", headers, body: JSON.stringify(body) });
const data = await res.json();
console.log(res.ok ? "Conexão criada: " + data.instance.instanceName + " (" + data.instance.status + ")" : "Erro: " + JSON.stringify(data));
'
