-- Chamados de suporte (só acrescenta uma tabela).
-- CreateTable
CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "tipo" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "urgencia" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "contato" TEXT,
    "status" TEXT NOT NULL DEFAULT 'aberto',
    "userId" TEXT,
    "userName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "navegador" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_numero_key" ON "support_tickets"("numero");

-- CreateIndex
CREATE INDEX "support_tickets_createdAt_idx" ON "support_tickets"("createdAt");
