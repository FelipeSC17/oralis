-- Consultas marcadas no simulador ("Testar a Bia"): ficam fora dos números e são apagadas no fim do dia.
ALTER TABLE "appointments" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;
