/**
 * Dados de exemplo da clínica Sorriso Perfeito.
 * Rodar: npm run db:setup (primeira vez) ou npm run db:reset (apaga tudo e recria).
 * As consultas de exemplo são criadas na semana atual, para a agenda nunca aparecer vazia.
 */
import { prisma } from '../src/lib/prisma.js';
import { addDays, fromClinicDateTime, startOfWeek, todayInClinic } from '../src/lib/time.js';

const dentists = [
  { key: 'beatriz', name: 'Dra. Beatriz Rocha', specialty: 'Clínica geral', color: 'sky' },
  { key: 'carlos', name: 'Dr. Carlos Lima', specialty: 'Implantodontia', color: 'emerald' },
  { key: 'ana', name: 'Dra. Ana Souza', specialty: 'Ortodontia', color: 'amber' },
] as const;

const procedures = [
  { slug: 'avaliacao', name: 'Avaliação inicial', durationMinutes: 30, priceCents: 0, priceFrom: false,
    description: 'Consulta de avaliação com exame clínico e plano de tratamento. Gratuita.' },
  { slug: 'limpeza', name: 'Limpeza (profilaxia)', durationMinutes: 60, priceCents: 18000, priceFrom: false,
    description: 'Remoção de tártaro e placa bacteriana, com polimento e aplicação de flúor.' },
  { slug: 'clareamento', name: 'Clareamento dental', durationMinutes: 60, priceCents: 90000, priceFrom: true,
    description: 'Clareamento em consultório; o valor final depende da técnica indicada na avaliação.' },
  { slug: 'restauracao', name: 'Restauração em resina', durationMinutes: 60, priceCents: 25000, priceFrom: true,
    description: 'Restauração estética de dente com cárie ou fratura.' },
  { slug: 'canal', name: 'Tratamento de canal', durationMinutes: 90, priceCents: 90000, priceFrom: true,
    description: 'Tratamento endodôntico; o valor varia conforme o dente.' },
  { slug: 'extracao', name: 'Extração simples', durationMinutes: 60, priceCents: 30000, priceFrom: true,
    description: 'Remoção de dente sem necessidade de cirurgia complexa.' },
  { slug: 'implante', name: 'Implante dentário', durationMinutes: 90, priceCents: 250000, priceFrom: true,
    description: 'Implante de titânio com coroa; exige avaliação e exames prévios.' },
  { slug: 'aparelho', name: 'Instalação de aparelho ortodôntico', durationMinutes: 60, priceCents: 180000, priceFrom: true,
    description: 'Aparelho fixo metálico ou estético; o valor depende do tipo escolhido.' },
  { slug: 'manutencao-aparelho', name: 'Manutenção de aparelho', durationMinutes: 30, priceCents: 15000, priceFrom: false,
    description: 'Ajuste mensal do aparelho ortodôntico.' },
];

// Segunda a sexta 08h–18h (almoço 12h–13h); sábado 08h–12h; domingo fechado.
const businessHours = [
  ...[1, 2, 3, 4, 5].map((weekday) => ({
    weekday, opensAt: '08:00', closesAt: '18:00', breakStart: '12:00', breakEnd: '13:00',
  })),
  { weekday: 6, opensAt: '08:00', closesAt: '12:00', breakStart: null, breakEnd: null },
];

const patients = [
  { name: 'Maria Oliveira', phone: '5511987654321' },
  { name: 'João Santos', phone: '5511976543210' },
  { name: 'Ana Paula Ferreira', phone: '5511965432109' },
  { name: 'Pedro Almeida', phone: '5511954321098' },
  { name: 'Juliana Costa', phone: '5511943210987' },
  { name: 'Lucas Martins', phone: '5511932109876' },
  { name: 'Fernanda Ribeiro', phone: '5511921098765' },
  { name: 'Rafael Gomes', phone: '5511910987654' },
];

// [dia da semana (0 = segunda), horário, paciente, procedimento, dentista, origem, status]
const sampleAppointments: [number, string, number, string, (typeof dentists)[number]['key'], 'bia' | 'recepcao', string][] = [
  [0, '09:00', 0, 'limpeza', 'beatriz', 'recepcao', 'confirmado'],
  [0, '14:00', 1, 'avaliacao', 'carlos', 'bia', 'confirmado'],
  [1, '08:30', 2, 'manutencao-aparelho', 'ana', 'recepcao', 'confirmado'],
  [1, '10:00', 3, 'implante', 'carlos', 'recepcao', 'agendado'],
  [2, '13:00', 4, 'clareamento', 'beatriz', 'bia', 'agendado'],
  [2, '15:30', 5, 'avaliacao', 'ana', 'bia', 'agendado'],
  [3, '09:00', 6, 'canal', 'beatriz', 'recepcao', 'agendado'],
  [3, '16:00', 7, 'avaliacao', 'carlos', 'bia', 'agendado'],
  [4, '11:00', 0, 'restauracao', 'beatriz', 'bia', 'agendado'],
  [4, '14:30', 2, 'aparelho', 'ana', 'recepcao', 'agendado'],
  [5, '09:00', 1, 'limpeza', 'beatriz', 'bia', 'agendado'],
];

async function main() {
  // Limpa na ordem certa (consultas dependem das outras tabelas).
  await prisma.outboundMessage.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.procedure.deleteMany();
  await prisma.dentist.deleteMany();
  await prisma.businessHour.deleteMany();

  await prisma.businessHour.createMany({ data: businessHours });

  // Convênios de exemplo. Administradores e configurações do painel (incluindo as chaves da IA)
  // NÃO são apagados pelo seed.
  await prisma.insurance.deleteMany();
  await prisma.insurance.createMany({
    data: ['Amil Dental', 'Bradesco Dental', 'SulAmérica Odonto', 'OdontoPrev'].map((name) => ({ name })),
  });

  const dentistIds = new Map<string, string>();
  for (const { key, ...data } of dentists) {
    dentistIds.set(key, (await prisma.dentist.create({ data })).id);
  }

  const procedureBySlug = new Map<string, { id: string; durationMinutes: number }>();
  for (const data of procedures) {
    const p = await prisma.procedure.create({ data });
    procedureBySlug.set(p.slug, p);
  }

  const patientIds: string[] = [];
  for (const data of patients) patientIds.push((await prisma.patient.create({ data })).id);

  const weekStart = startOfWeek(todayInClinic());
  for (const [dayOffset, time, patientIdx, slug, dentistKey, source, status] of sampleAppointments) {
    const procedure = procedureBySlug.get(slug)!;
    const startsAt = fromClinicDateTime(addDays(weekStart, dayOffset), time);
    await prisma.appointment.create({
      data: {
        patientId: patientIds[patientIdx]!,
        dentistId: dentistIds.get(dentistKey)!,
        procedureId: procedure.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + procedure.durationMinutes * 60_000),
        source,
        status,
      },
    });
  }

  const history = await seedHistory(weekStart, [...dentistIds.values()], procedureBySlug);

  console.log(
    `✔ Dados de exemplo criados: ${dentists.length} dentistas, ${procedures.length} procedimentos, ` +
      `${patients.length} pacientes, ${sampleAppointments.length} consultas na semana de ${weekStart}`,
  );
  console.log(
    `✔ Histórico de demonstração (últimos 90 dias): ${history.leads} leads, ${history.evaluations} avaliações, ` +
      `${history.treatments} tratamentos realizados`,
  );
}

// ─── Histórico de demonstração ───────────────────────────────
// Leads, conversas e consultas fictícias dos últimos 90 dias, para o dashboard ter números
// numa apresentação. Tudo antes da semana atual (não polui a agenda de hoje).

/** Gerador pseudoaleatório com semente fixa: o histórico sai igual toda vez. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const FIRST = ['Ana', 'Bruno', 'Carla', 'Daniel', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina', 'Leonardo', 'Mariana', 'Nicolas', 'Olívia', 'Paulo', 'Renata', 'Sérgio', 'Tatiane', 'Vinícius'];
const LAST = ['Silva', 'Souza', 'Oliveira', 'Pereira', 'Lima', 'Carvalho', 'Ribeiro', 'Almeida', 'Gomes', 'Martins', 'Araújo', 'Barbosa'];
const OPENERS = [
  'Oi, quanto custa uma limpeza?',
  'Boa tarde! Vocês fazem clareamento?',
  'Estou com dor no dente, conseguem me atender?',
  'Queria saber sobre aparelho ortodôntico',
  'Aceitam Bradesco Dental?',
  'Gostaria de marcar uma avaliação',
  'Quanto fica um implante?',
];
const TREATMENTS = ['limpeza', 'limpeza', 'restauracao', 'clareamento', 'aparelho', 'canal', 'implante'];

/** Horário válido de atendimento para a data (seg–sex 8h–17h sem almoço; sáb 8h–11h30). */
function slotTime(date: string, rand: () => number) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const options =
    weekday === 6
      ? ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00']
      : ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];
  return options[Math.floor(rand() * options.length)]!;
}

/** Pula domingos (clínica fechada). */
const workday = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() === 0 ? addDays(date, 1) : date);

async function seedHistory(
  weekStart: string,
  dentistIds: string[],
  procedures: Map<string, { id: string; durationMinutes: number }>,
) {
  const rand = seededRandom(20261029);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]!;
  const today = todayInClinic();
  const weekStartAt = fromClinicDateTime(weekStart, '00:00');
  const result = { leads: 0, evaluations: 0, treatments: 0 };

  const createAppointment = async (patientId: string, slug: string, startsAt: Date, createdAt: Date, status: string) => {
    const procedure = procedures.get(slug)!;
    await prisma.appointment.create({
      data: {
        patientId,
        dentistId: pick(dentistIds),
        procedureId: procedure.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + procedure.durationMinutes * 60_000),
        source: rand() < 0.65 ? 'bia' : 'recepcao',
        status,
        createdAt,
      },
    });
  };

  for (let i = 0; i < 110; i++) {
    // Mais leads nos dias recentes (crescimento), para a comparação entre períodos fazer sentido.
    const daysAgo = Math.floor(Math.pow(rand(), 1.35) * 89) + 1;
    const contactDay = addDays(today, -daysAgo);
    const created = fromClinicDateTime(contactDay, `${String(8 + Math.floor(rand() * 12)).padStart(2, '0')}:${rand() < 0.5 ? '00' : '30'}`);
    const at = (minutes: number) => new Date(created.getTime() + minutes * 60_000);

    const patient = await prisma.patient.create({
      data: {
        name: `${pick(FIRST)} ${pick(LAST)}`,
        phone: `5511${String(970000000 + i * 7919).slice(0, 9)}`,
        createdAt: created,
      },
    });
    result.leads++;

    const responded = rand() < 0.88;
    const conversation = await prisma.conversation.create({
      data: { patientId: patient.id, channel: 'simulador', createdAt: created, lastMessageAt: responded ? at(2) : created },
    });
    await prisma.message.createMany({
      data: [
        { conversationId: conversation.id, role: 'bia', content: 'Olá! 😊 Eu sou a Bia, assistente virtual da clínica Sorriso Perfeito. Como posso te ajudar?', createdAt: created },
        ...(responded
          ? [
              { conversationId: conversation.id, role: 'paciente', content: pick(OPENERS), createdAt: at(1) },
              { conversationId: conversation.id, role: 'bia', content: 'Claro! Posso te ajudar com isso e já ver um horário para você.', createdAt: at(2) },
            ]
          : []),
      ],
    });

    if (!responded || rand() > 0.45) continue;

    // Avaliação marcada alguns dias depois do contato. Se cairia na semana atual,
    // vai para a próxima semana (ainda "agendada"), para não poluir a agenda de hoje.
    let evalDay = workday(addDays(contactDay, 2 + Math.floor(rand() * 5)));
    let evalStart = fromClinicDateTime(evalDay, slotTime(evalDay, rand));
    const upcoming = evalStart >= weekStartAt;
    if (upcoming) {
      evalDay = workday(addDays(weekStart, 7 + Math.floor(rand() * 5)));
      evalStart = fromClinicDateTime(evalDay, slotTime(evalDay, rand));
    }

    const roll = rand();
    const evalStatus = upcoming ? 'agendado' : roll < 0.8 ? 'concluido' : roll < 0.92 ? 'faltou' : 'cancelado';
    await createAppointment(patient.id, 'avaliacao', evalStart, at(3), evalStatus);
    result.evaluations++;

    // Parte de quem passou na avaliação fecha um tratamento (= venda).
    if (evalStatus !== 'concluido' || rand() > 0.5) continue;
    const treatmentDay = workday(addDays(evalDay, 3 + Math.floor(rand() * 8)));
    const treatmentStart = fromClinicDateTime(treatmentDay, slotTime(treatmentDay, rand));
    if (treatmentStart >= weekStartAt) continue;
    await createAppointment(patient.id, pick(TREATMENTS), treatmentStart, new Date(evalStart.getTime() + 3_600_000), 'concluido');
    result.treatments++;
  }

  return result;
}

main()
  .catch((err) => {
    console.error('❌ Falha ao popular o banco:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
