# Servidor (API) do Oralis em produção.
FROM node:22-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
# Sem scripts: o "prisma generate" do postinstall precisa do schema, que vem no próximo passo.
RUN npm ci --ignore-scripts
COPY . .
# Gera o cliente do banco antes de compilar (o código usa os tipos dele) e de novo depois de enxugar.
RUN npx prisma generate && npm run build && npm prune --omit=dev && npx prisma generate

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
# Certificado raiz do Supabase: a conexão com o banco confere a identidade do servidor.
COPY --from=build --chown=node:node /app/certs ./certs
COPY --from=build --chown=node:node /app/prisma.config.ts /app/package.json ./
USER node
EXPOSE 3333
# Aplica as migrações pendentes (só acrescentam) e liga o servidor.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
