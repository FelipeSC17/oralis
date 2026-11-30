-- Mais opções de IA para a Bia: GPT (OpenAI), Grok (xAI) e DeepSeek.
ALTER TABLE "clinic_settings" ADD COLUMN "openaiModel" TEXT NOT NULL DEFAULT 'gpt-5.4-mini';
ALTER TABLE "clinic_settings" ADD COLUMN "grokModel" TEXT NOT NULL DEFAULT 'grok-4-1-fast-non-reasoning';
ALTER TABLE "clinic_settings" ADD COLUMN "deepseekModel" TEXT NOT NULL DEFAULT 'deepseek-chat';
ALTER TABLE "clinic_settings" ADD COLUMN "openaiApiKey" TEXT;
ALTER TABLE "clinic_settings" ADD COLUMN "grokApiKey" TEXT;
ALTER TABLE "clinic_settings" ADD COLUMN "deepseekApiKey" TEXT;
