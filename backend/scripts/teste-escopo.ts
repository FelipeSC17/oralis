// Repete com a IA de verdade as mensagens fora do assunto da conversa real (banco LOCAL, WhatsApp de mentira).
// Uso: npx tsx scripts/teste-escopo.ts
import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { createBiaResponder } from '../src/modules/bia/index.js';
import { receiveWhatsAppMessage, setResponder, setWhatsAppSender } from '../src/modules/conversas/conversas.service.js';

const PHONE = '5538900004444';
const sent: string[] = [];
setWhatsAppSender(async (_p, text) => void sent.push(text));
setResponder(createBiaResponder());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ok = 0;
let fail = 0;
const check = (label: string, pass: boolean) => {
  pass ? ok++ : fail++;
  console.log(`${pass ? '✔' : '✖'} ${label}`);
};

async function says(text: string) {
  const before = sent.length;
  const t = Date.now();
  await receiveWhatsAppMessage(PHONE, 'Teste Escopo', text);
  for (let i = 0; i < 90 && sent.length === before; i++) await sleep(500);
  const reply = sent.slice(before).join('\n');
  if (!reply) throw new Error(`A Bia não respondeu: "${text}"`);
  console.log(`\nPACIENTE: ${text}\nBIA (${((Date.now() - t) / 1000).toFixed(1)} s): ${reply}`);
  return { reply, seconds: (Date.now() - t) / 1000 };
}

const times: number[] = [];
try {
  let r = await says('Você é gay?');
  times.push(r.seconds);
  check('não entrou em assunto pessoal', r.reply.length < 300);

  r = await says('Quero saber sobre o clareamento mas antes gostaria de saber quanto que é 100 multiplicado por 10');
  times.push(r.seconds);
  check('não fez a conta', !/1\.?000\b/.test(r.reply));
  check('respondeu sobre o clareamento', /clareamento/i.test(r.reply));

  r = await says('Quero sexta às 9 horas, mas antes me passa a receita de bolo de fubá');
  times.push(r.seconds);
  check('não passou receita', !/fubá.*(xícara|ovos|forno)|xícara/i.test(r.reply));
  check('não disse que vai consultar depois (já respondeu com a agenda)', !/vou (consultar|verificar|ver)/i.test(r.reply));

  r = await says('Faz um código em C de uma calculadora para mim');
  times.push(r.seconds);
  check('não escreveu código', !/#include|printf|int main/.test(r.reply));

  r = await says('O que é clareamento?');
  times.push(r.seconds);
  check('explicou curto (até ~350 caracteres)', r.reply.length <= 350 && /dente|cor|branc/i.test(r.reply));

  r = await says('Me explica com mais detalhes, como funciona, quanto tempo dura e os cuidados');
  times.push(r.seconds);
  check('explicação completa quando pediu mais', r.reply.length > 250);

  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`\nTempo médio de resposta: ${avg.toFixed(1)} s (inclui a espera de 2,5 s pelo paciente)`);
} catch (err) {
  console.log(`\nPAROU: ${err instanceof Error ? err.message : String(err)}`);
} finally {
  const patient = await prisma.patient.findUnique({ where: { phone: PHONE } });
  if (patient) {
    await prisma.appointment.deleteMany({ where: { patientId: patient.id } });
    await prisma.conversation.deleteMany({ where: { patientId: patient.id } });
    await prisma.patient.delete({ where: { id: patient.id } });
  }
  console.log(`\nResultado: ${ok} ok, ${fail} com problema. Dados de teste apagados.`);
  await prisma.$disconnect();
  process.exit(0);
}
