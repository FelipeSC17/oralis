// Teste completo de ponta a ponta no banco LOCAL, com a IA de verdade e um WhatsApp de mentira (nada sai do computador).
// Uso: npx tsx scripts/teste-completo.ts
import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { toClinicDateTime } from '../src/lib/time.js';
import { createBiaResponder } from '../src/modules/bia/index.js';
import { deliverAutomaticMessage, receiveWhatsAppMessage, setResponder, setWhatsAppSender } from '../src/modules/conversas/conversas.service.js';
import { renderMessage } from '../src/modules/mensagens/mensagens.templates.js';
import { startAutomaticMessages, stopAutomaticMessages } from '../src/modules/mensagens/mensagens.service.js';
import { getClinicProfile } from '../src/modules/settings/settings.service.js';

const PHONE = '5538900003333';
const sent: string[] = [];
setWhatsAppSender(async (_phone, text) => void sent.push(text));
setResponder(createBiaResponder());
startAutomaticMessages();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ok = 0;
let fail = 0;
const check = (label: string, pass: boolean) => {
  pass ? ok++ : fail++;
  console.log(`${pass ? '✔' : '✖'} ${label}`);
};

/** Paciente manda mensagem e espera a Bia responder (ela espera 3,5 s + tempo da IA). */
async function patientSays(text: string) {
  const before = sent.length;
  console.log(`\nPACIENTE: ${text}`);
  await receiveWhatsAppMessage(PHONE, 'Carla Teste', text);
  for (let i = 0; i < 60 && sent.length === before; i++) await sleep(1000);
  await sleep(1500);
  const replies = sent.slice(before);
  replies.forEach((r) => console.log(`BIA: ${r}`));
  return replies.join('\n');
}

const appointments = async () => {
  const patient = await prisma.patient.findUnique({ where: { phone: PHONE } });
  if (!patient) return [];
  return prisma.appointment.findMany({ where: { patientId: patient.id }, orderBy: { createdAt: 'asc' }, include: { procedure: true } });
};

try {
  const r1 = await patientSays('Oi, boa tarde! Quanto custa a limpeza?');
  check('respondeu o preço da limpeza com valor', /R\$\s?\d/.test(r1));
  check('não mandou aviso de privacidade sem o paciente perguntar', !/privacidade|lgpd/i.test(r1));
  check('não falou de erro/sistema/instabilidade', !/instabilidade|erro|sistema/i.test(r1));

  const r2 = await patientSays('Quero marcar uma limpeza. Que horários vocês têm na próxima segunda de manhã?');
  check('ofereceu horários', /\d{1,2}[:h]\d{0,2}/.test(r2));
  check('continua sem falar de privacidade', !/privacidade|lgpd/i.test(r2));

  const r3 = await patientSays('Pode ser o primeiro horário que você falou. Confirmo, pode marcar.');
  await sleep(10_000); // confirmação automática sai 8 s depois
  const booked = (await appointments()).find((a) => a.status === 'agendado');
  check('consulta criada na agenda', Boolean(booked));
  check('Bia confirmou dia e hora', /\d{2}\/\d{2}|segunda/i.test(r3));
  check('mensagem automática de confirmação enviada', sent.some((s) => /ficou marcada para/.test(s)));
  const reminderQueued = booked ? await prisma.outboundMessage.count({ where: { appointmentId: booked.id, kind: 'lembrete_24h', status: 'agendada' } }) : 0;
  check('lembrete de 24 h agendado', reminderQueued === 1);

  if (booked) {
    // Simula o lembrete chegando (como se fosse 24 h antes).
    const reminder = renderMessage('lembrete_24h', { patientName: 'Carla Teste', procedure: booked.procedure.name, dentist: '—', startsAt: booked.startsAt }, await getClinicProfile());
    await deliverAutomaticMessage(booked.patientId, reminder, 'whatsapp');
    console.log(`\nLEMBRETE: ${reminder}`);

    const r4 = await patientSays('Não vou conseguir ir não');
    const afterNo = await prisma.appointment.findUniqueOrThrow({ where: { id: booked.id } });
    check('desmarcou a consulta', afterNo.status === 'cancelado');
    check('perguntou dia e horário para remarcar', /dia|horário|quando/i.test(r4));
    check('sem mensagem automática de cancelamento', !sent.some((s) => /foi cancelada/.test(s)));

    const day = toClinicDateTime(new Date(booked.startsAt.getTime() + 2 * 86_400_000));
    await patientSays(`Pode ser dia ${day.date.slice(8, 10)}/${day.date.slice(5, 7)} às 15h?`);
    const rebooked = (await appointments()).filter((a) => a.status === 'agendado');
    check('remarcou para o novo dia e horário', rebooked.length === 1);
  }

  const status = async () => (await prisma.conversation.findFirst({ where: { patient: { phone: PHONE } }, orderBy: { lastMessageAt: 'desc' } }))?.status;
  await sleep(12_000); // deixa sair a confirmação automática da remarcação antes da próxima pergunta
  const rPriv = await patientSays('O que vocês fazem com os meus dados?');
  check('quando perguntou sobre dados, explicou e passou o link', /\/privacidade/.test(rPriv));

  const r5 = await patientSays('Vc é humano?');
  check('respondeu com honestidade (assistente virtual)', /assistente|virtual/i.test(r5));
  check('continuou com a Bia (não passou sozinha)', (await status()) === 'bia');

  await patientSays('Quero falar com uma pessoa, por favor');
  check('passou para a recepção quando o paciente pediu', (await status()) === 'humano');
} finally {
  stopAutomaticMessages();
  const patient = await prisma.patient.findUnique({ where: { phone: PHONE } });
  if (patient) {
    await prisma.outboundMessage.deleteMany({ where: { patientId: patient.id } });
    await prisma.appointment.deleteMany({ where: { patientId: patient.id } });
    await prisma.conversation.deleteMany({ where: { patientId: patient.id } });
    await prisma.patient.delete({ where: { id: patient.id } });
  }
  console.log(`\nResultado: ${ok} ok, ${fail} com problema. Dados de teste apagados.`);
  await prisma.$disconnect();
  process.exit(0);
}
