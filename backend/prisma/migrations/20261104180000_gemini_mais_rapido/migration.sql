-- O gemini-3.8-flash grátis vive sobrecarregado; o 3.5-flash respondeu em ~4 s nas medições de 04/11/2026.
ALTER TABLE "clinic_settings" ALTER COLUMN "geminiModel" SET DEFAULT 'gemini-3.5-flash';
-- Quem ainda está no modelo padrão antigo passa para o mais rápido (quem escolheu outro no painel não muda).
UPDATE "clinic_settings" SET "geminiModel" = 'gemini-3.5-flash' WHERE "geminiModel" = 'gemini-3.8-flash';
