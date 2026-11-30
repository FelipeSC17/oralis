-- Perfil de acesso: quem já tinha conta continua administrador.
ALTER TABLE "admin_users" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'administrador';
