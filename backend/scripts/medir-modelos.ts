// Mede a velocidade dos modelos Gemini disponíveis na chave, com as instruções reais da Bia. Não grava nada.
// Uso: npx tsx scripts/medir-modelos.ts
import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod/v4';
import { prisma } from '../src/lib/prisma.js';
import { getClinicInfo } from '../src/modules/agenda/agenda.service.js';
import { buildDateContext, buildSystemPrompt } from '../src/modules/bia/bia.prompt.js';
import { createBiaTools } from '../src/modules/bia/bia.tools.js';
import { getActiveAi, getClinicProfile } from '../src/modules/settings/settings.service.js';

const ai = await getActiveAi();
if (!ai || ai.provider !== 'gemini') throw new Error('Sem Gemini configurado');
const g = new GoogleGenAI({ apiKey: ai.apiKey });

const available: string[] = [];
for await (const m of await g.models.list({ config: { pageSize: 100 } })) {
  const name = m.name?.replace('models/', '') ?? '';
  if (/^gemini-[\d.]+-flash(-lite)?$/.test(name) && m.supportedActions?.includes('generateContent')) available.push(name);
}
console.log('Modelos flash na chave:', available.join(', '));

const [clinic, info] = await Promise.all([getClinicInfo(), getClinicProfile()]);
const tools = createBiaTools({ conversationId: 'x', patient: { id: 'x', name: 'Teste', phone: '0' }, history: [] });
const config = {
  systemInstruction: `${buildSystemPrompt(clinic, info)}\n\n${buildDateContext()}`,
  tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: z.toJSONSchema(t.inputSchema) })) }],
  maxOutputTokens: 1000,
  httpOptions: { timeout: 30_000 },
};

for (const model of available) {
  const times: string[] = [];
  let sample = '';
  for (let i = 0; i < 2; i++) {
    const t = Date.now();
    try {
      const r = await g.models.generateContent({ model, contents: [{ role: 'user', parts: [{ text: 'Fazem clareamento? Quanto custa?' }] }], config });
      times.push(`${((Date.now() - t) / 1000).toFixed(1)}s`);
      sample = (r.text ?? '').slice(0, 60);
    } catch (e) {
      times.push(`erro ${(e as { status?: number }).status ?? ''} ${((Date.now() - t) / 1000).toFixed(1)}s`);
    }
  }
  console.log(`${model.padEnd(24)} ${times.join(' | ')}  ${sample}`);
}
await prisma.$disconnect();
