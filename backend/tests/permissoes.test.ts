// Testes de segurança da API num esquema NOVO e vazio do PostgreSQL local (nunca nos dados reais).
// Liga a API numa porta livre, cria uma conta de cada perfil e tenta furar as regras.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { parse } from 'dotenv';

// Mesmo servidor do .env, mas num esquema descartável (apagado no fim).
const schema = `teste_${randomBytes(4).toString('hex')}`;
const baseUrl = new URL(parse(readFileSync(join(import.meta.dirname, '..', '.env'))).DATABASE_URL ?? '');
if (!baseUrl.protocol.startsWith('postgres')) throw new Error('Os testes precisam do PostgreSQL local (banco-local/)');
if (!/^(localhost|127\.0\.0\.1)$/.test(baseUrl.hostname)) throw new Error('Por segurança, os testes só rodam num banco deste computador');
baseUrl.searchParams.set('schema', schema);
process.env.DATABASE_URL = baseUrl.toString();
process.env.CORS_ORIGIN = 'http://localhost:3000';
process.env.TRUST_PROXY = 'false';
process.env.LOG_LEVEL = 'fatal';
// WhatsApp "ligado" com uma Evolution que não existe: só para testar o webhook.
process.env.EVOLUTION_API_URL = 'http://127.0.0.1:9';
process.env.EVOLUTION_API_KEY = 'chave-de-teste';
process.env.EVOLUTION_INSTANCE_NAME = 'teste';
process.env.WEBHOOK_SECRET = 's'.repeat(40);
// A Bia espera o paciente terminar de digitar; nos testes, só um instante.
process.env.BIA_REPLY_WAIT_MS = '300';

execSync('npx prisma migrate deploy', { cwd: join(import.meta.dirname, '..'), env: process.env, stdio: 'ignore', shell: true });

const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/lib/prisma.js');
const { hashPassword } = await import('../src/lib/crypto.js');

const SENHA = 'SenhaDeTeste123';
const ORIGEM = { Origin: 'http://localhost:3000' };
let base = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

async function call(method: string, path: string, opts: { cookie?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
      ...ORIGEM,
      ...opts.headers,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return res;
}

async function login(email: string, role: string, password = SENHA) {
  const res = await call('POST', '/api/auth/login', { body: { email, password, role } });
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  return { status: res.status, cookie };
}

let adminCookie = '';
let recepCookie = '';

before(async () => {
  const passwordHash = await hashPassword(SENHA);
  await prisma.adminUser.create({ data: { name: 'Admin Teste', email: 'admin@teste.local', role: 'administrador', passwordHash } });
  await prisma.adminUser.create({ data: { name: 'Recepção Teste', email: 'recep@teste.local', role: 'recepcao', passwordHash } });
  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  adminCookie = (await login('admin@teste.local', 'administrador')).cookie!;
  recepCookie = (await login('recep@teste.local', 'recepcao')).cookie!;
});

after(async () => {
  server?.close();
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await prisma.$disconnect();
});

const ROTAS_DA_EQUIPE = ['/api/agenda', '/api/clinica', '/api/conversas', '/api/dashboard', '/api/mensagens', '/api/mensagens/resumo', '/api/suporte'];
const ROTAS_DO_ADMIN = ['/api/admin/clinica', '/api/admin/procedimentos', '/api/admin/dentistas', '/api/admin/equipe', '/api/admin/ia', '/api/admin/whatsapp', '/api/admin/auditoria'];

describe('sem login', () => {
  test('nenhuma rota com dados abre', async () => {
    for (const path of [...ROTAS_DA_EQUIPE, ...ROTAS_DO_ADMIN]) {
      assert.equal((await call('GET', path)).status, 401, path);
    }
  });

  test('cookie inventado não abre nada', async () => {
    assert.equal((await call('GET', '/api/agenda', { cookie: 'sp_admin=token-falso' })).status, 401);
  });
});

describe('login', () => {
  test('senha errada é recusada', async () => {
    assert.equal((await login('admin@teste.local', 'administrador', 'errada123')).status, 401);
  });

  test('recepção não entra escolhendo o perfil Administração', async () => {
    assert.equal((await login('recep@teste.local', 'administrador')).status, 401);
  });

  test('a senha nunca volta na resposta', async () => {
    const res = await call('GET', '/api/auth/status', { cookie: adminCookie });
    const text = await res.text();
    assert.ok(!/passwordHash|scrypt\$/.test(text));
  });
});

describe('recepção', () => {
  test('usa agenda, conversas e visão geral', async () => {
    for (const path of ROTAS_DA_EQUIPE) assert.equal((await call('GET', path, { cookie: recepCookie })).status, 200, path);
  });

  test('não abre nenhuma área do administrador', async () => {
    for (const path of ROTAS_DO_ADMIN) assert.equal((await call('GET', path, { cookie: recepCookie })).status, 403, path);
  });

  test('não consegue se promover nem criar administrador', async () => {
    const res = await call('POST', '/api/admin/equipe', {
      cookie: recepCookie,
      body: { name: 'Invasor', email: 'invasor@teste.local', password: SENHA, role: 'administrador' },
    });
    assert.equal(res.status, 403);
    assert.equal(await prisma.adminUser.count({ where: { email: 'invasor@teste.local' } }), 0);
  });

  test('não muda preço nem chave da IA', async () => {
    assert.equal((await call('PUT', '/api/admin/ia', { cookie: recepCookie, body: { provider: 'gemini' } })).status, 403);
    assert.equal((await call('POST', '/api/admin/whatsapp/qrcode', { cookie: recepCookie, body: {} })).status, 403);
    assert.equal((await call('POST', '/api/admin/whatsapp/desconectar', { cookie: recepCookie, body: {} })).status, 403);
    // "Testar a Bia" é só do administrador.
    assert.equal((await call('POST', '/api/conversas', { cookie: recepCookie, body: { name: 'Teste', phone: '11911112222' } })).status, 403);
    assert.equal((await call('POST', '/api/admin/simulador/limpar', { cookie: recepCookie, body: {} })).status, 403);
  });
});

describe('administrador', () => {
  test('abre as áreas do administrador', async () => {
    for (const path of ROTAS_DO_ADMIN) assert.equal((await call('GET', path, { cookie: adminCookie })).status, 200, path);
  });

  test('a chave da IA nunca volta inteira', async () => {
    const res = await call('GET', '/api/admin/ia', { cookie: adminCookie });
    assert.ok(!/AIza[\w-]{20,}|sk-ant-[\w-]{20,}/.test(await res.text()));
  });
});

describe('proteções gerais', () => {
  test('ação vinda de outro site é bloqueada (CSRF)', async () => {
    const res = await call('POST', '/api/conversas', {
      cookie: adminCookie,
      body: { name: 'Teste', phone: '11988887777' },
      headers: { Origin: 'https://site-malicioso.example' },
    });
    assert.equal(res.status, 403);
  });

  test('corpo gigante é recusado', async () => {
    const res = await call('POST', '/api/auth/login', { body: { email: 'a@b.c', password: 'x'.repeat(200_000), role: 'recepcao' } });
    assert.equal(res.status, 413);
  });

  test('webhook do WhatsApp sem o segredo é recusado', async () => {
    const res = await call('POST', '/webhook/whatsapp', { body: { event: 'messages.upsert', instance: 'teste', data: {} } });
    assert.equal(res.status, 401);
  });

  test('cabeçalhos de segurança presentes', async () => {
    const res = await call('GET', '/health');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
  });
});

describe('suporte', () => {
  test('recepção abre chamado e recebe o número da OS', async () => {
    const res = await call('POST', '/api/suporte', {
      cookie: recepCookie,
      body: { tipo: 'erro', area: 'Agenda', urgencia: 'alta', descricao: 'O botão de salvar não responde.', navegador: 'Teste' },
    });
    assert.equal(res.status, 201);
    const ticket = (await res.json()) as { codigo: string; userName: string };
    assert.match(ticket.codigo, /^OS-\d{4}$/);
    assert.equal(ticket.userName, 'Recepção Teste');
  });

  test('chamado sem descrição é recusado', async () => {
    const res = await call('POST', '/api/suporte', { cookie: adminCookie, body: { tipo: 'erro', area: 'Agenda', urgencia: 'baixa', descricao: 'curto' } });
    assert.equal(res.status, 400);
  });

  test('sem login não abre chamado', async () => {
    const res = await call('POST', '/api/suporte', { body: { tipo: 'erro', area: 'Agenda', urgencia: 'baixa', descricao: 'Teste sem login aqui' } });
    assert.equal(res.status, 401);
  });
});

describe('respostas da Bia', () => {
  test('mensagens seguidas recebem uma resposta só e a conversa continua com a Bia', async () => {
    const start = await call('POST', '/api/conversas', { cookie: adminCookie, body: { name: 'Paciente Rajada', phone: '11977776666' } });
    assert.equal(start.status, 201);
    const { id } = (await start.json()) as { id: string };

    for (const content of ['Oi', 'Tudo bem?', 'Quanto custa a limpeza?']) {
      assert.equal((await call('POST', `/api/conversas/${id}/mensagens`, { cookie: adminCookie, body: { content } })).status, 201);
    }
    await new Promise((resolve) => setTimeout(resolve, 2500));

    const conversation = await prisma.conversation.findUniqueOrThrow({ where: { id }, include: { messages: true } });
    const biaReplies = conversation.messages.filter((m) => m.role === 'bia').length;
    // Saudação inicial + uma resposta para as três mensagens.
    assert.equal(biaReplies, 2);
    // A Bia nunca passa para a recepção sozinha (só se o paciente pedir ou a recepção assumir).
    assert.equal(conversation.status, 'bia');

    // Mais uma rodada de mensagens: continua com a Bia e ela não repete a mesma resposta.
    for (const content of ['Oi?', 'Alguém aí?', 'Vc é humano?', 'Oi', 'Responde', 'Oi de novo', 'Mais uma']) {
      await call('POST', `/api/conversas/${id}/mensagens`, { cookie: adminCookie, body: { content } });
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const later = await prisma.conversation.findUniqueOrThrow({ where: { id }, include: { messages: true } });
    assert.equal(later.status, 'bia');
    assert.equal(later.messages.filter((m) => m.role === 'bia').length, 2);
  });
});

describe('LGPD', () => {
  test('página pública mostra só nome e contatos da clínica, sem login', async () => {
    const res = await call('GET', '/api/publico/clinica');
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys((await res.json()) as object).sort(), ['address', 'name', 'phone', 'whatsapp']);
  });

  test('recepção não exporta nem apaga dados de pacientes', async () => {
    assert.equal((await call('GET', '/api/admin/pacientes?busca=Paciente', { cookie: recepCookie })).status, 403);
    assert.equal((await call('DELETE', '/api/admin/pacientes/qualquer', { cookie: recepCookie, body: {} })).status, 403);
  });

  test('administrador exporta e apaga os dados de um paciente a pedido dele', async () => {
    const patient = await prisma.patient.create({ data: { name: 'Titular LGPD', phone: '11944443333' } });
    const conversation = await prisma.conversation.create({ data: { patientId: patient.id, channel: 'whatsapp' } });
    await prisma.message.create({ data: { conversationId: conversation.id, role: 'paciente', content: 'Estou com dor no dente' } });

    const found = (await (await call('GET', '/api/admin/pacientes?busca=Titular', { cookie: adminCookie })).json()) as { id: string }[];
    assert.ok(found.some((p) => p.id === patient.id));

    const exported = await call('GET', `/api/admin/pacientes/${patient.id}/exportar`, { cookie: adminCookie });
    assert.equal(exported.status, 200);
    assert.match(await exported.text(), /Estou com dor no dente/);

    assert.equal((await call('DELETE', `/api/admin/pacientes/${patient.id}`, { cookie: adminCookie, body: {} })).status, 200);
    const after = await prisma.patient.findUniqueOrThrow({ where: { id: patient.id } });
    assert.equal(after.name, 'Paciente removido (LGPD)');
    assert.ok(!after.phone.includes('44443333'));
    assert.equal(await prisma.conversation.count({ where: { patientId: patient.id } }), 0);
    const actions = (await prisma.auditLog.findMany({ select: { action: true } })).map((a) => a.action);
    assert.ok(actions.includes('lgpd.dados-exportados') && actions.includes('lgpd.dados-apagados'));
  });

  test('situação do WhatsApp para o aviso do painel exige login', async () => {
    assert.equal((await call('GET', '/api/whatsapp/situacao')).status, 401);
    assert.equal((await call('GET', '/api/whatsapp/situacao', { cookie: recepCookie })).status, 200);
  });
});

describe('simulador', () => {
  test('ninguém fala como paciente numa conversa real do WhatsApp', async () => {
    const patient = await prisma.patient.create({ data: { name: 'Paciente Real', phone: '11933332222' } });
    const real = await prisma.conversation.create({ data: { patientId: patient.id, channel: 'whatsapp' } });
    const res = await call('POST', `/api/conversas/${real.id}/mensagens`, { cookie: adminCookie, body: { content: 'mensagem falsa' } });
    assert.equal(res.status, 403);
    assert.equal(await prisma.message.count({ where: { conversationId: real.id } }), 0);
  });

  test('limpar apaga só os testes: conversa do simulador e consulta de teste somem, o paciente real fica', async () => {
    const dentist = await prisma.dentist.create({ data: { name: 'Dra. Limpeza', specialty: 'Clínica geral' } });
    const procedure = await prisma.procedure.create({ data: { slug: 'teste-limpeza', name: 'Teste', description: 'x', durationMinutes: 30, priceCents: 0 } });
    const fake = await prisma.patient.create({ data: { name: 'Só Teste', phone: '11922221111' } });
    await prisma.conversation.create({ data: { patientId: fake.id, channel: 'simulador' } });
    const startsAt = new Date(Date.now() + 5 * 86_400_000);
    const testAppt = await prisma.appointment.create({
      data: { patientId: fake.id, dentistId: dentist.id, procedureId: procedure.id, startsAt, endsAt: new Date(startsAt.getTime() + 1_800_000), isTest: true },
    });
    const real = await prisma.patient.findUniqueOrThrow({ where: { phone: '11933332222' } });

    const res = await call('POST', '/api/admin/simulador/limpar', { cookie: adminCookie, body: {} });
    assert.equal(res.status, 200);
    assert.equal(await prisma.appointment.count({ where: { id: testAppt.id } }), 0);
    assert.equal(await prisma.conversation.count({ where: { channel: 'simulador' } }), 0);
    assert.equal(await prisma.patient.count({ where: { id: fake.id } }), 0);
    assert.equal(await prisma.patient.count({ where: { id: real.id } }), 1);
  });
});

describe('agenda', () => {
  test('cinco pedidos simultâneos para o mesmo horário: só um é marcado', async () => {
    const dentist = await prisma.dentist.create({ data: { name: 'Dra. Teste', specialty: 'Clínica geral' } });
    const procedure = await prisma.procedure.create({
      data: { slug: 'teste-avaliacao', name: 'Avaliação', description: 'Teste', durationMinutes: 30, priceCents: 0 },
    });
    await prisma.businessHour.createMany({
      data: Array.from({ length: 7 }, (_, weekday) => ({ weekday, opensAt: '08:00', closesAt: '18:00' })),
    });
    // Amanhã, no fuso da clínica.
    const amanha = new Date(Date.now() + 36 * 3_600_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

    const pedidos = Array.from({ length: 5 }, (_, i) =>
      call('POST', '/api/agendamentos', {
        cookie: adminCookie,
        body: {
          patientName: `Paciente ${i}`,
          patientPhone: `1198888000${i}`,
          procedureId: procedure.id,
          dentistId: dentist.id,
          date: amanha,
          time: '10:00',
        },
      }).then((r) => r.status),
    );
    const status = await Promise.all(pedidos);
    assert.equal(status.filter((s) => s === 201).length, 1, `respostas: ${status.join(',')}`);
    assert.equal(status.filter((s) => s === 409).length, 4, `respostas: ${status.join(',')}`);
    assert.equal(await prisma.appointment.count({ where: { dentistId: dentist.id } }), 1);
  });
});

describe('lembretes e falta', () => {
  test('consulta futura ganha o lembrete de 24 h perguntando se vai comparecer; consulta perdida ganha aviso de falta', async () => {
    const { startAutomaticMessages, stopAutomaticMessages } = await import('../src/modules/mensagens/mensagens.service.js');
    const dentist = await prisma.dentist.create({ data: { name: 'Dr. Lembrete', specialty: 'Clínica geral' } });
    const procedure = await prisma.procedure.create({
      data: { slug: 'teste-lembrete', name: 'Limpeza', description: 'Teste', durationMinutes: 30, priceCents: 18000 },
    });
    // Consulta de 2 h atrás que ninguém marcou como "Compareceu".
    const patient = await prisma.patient.create({ data: { name: 'Paciente Sumido', phone: '11966665555' } });
    const past = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        dentistId: dentist.id,
        procedureId: procedure.id,
        startsAt: new Date(Date.now() - 2 * 3_600_000),
        endsAt: new Date(Date.now() - 90 * 60_000),
      },
    });

    startAutomaticMessages();
    try {
      // Daqui a 3 dias, às 09:00.
      const date = new Date(Date.now() + 3 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const res = await call('POST', '/api/agendamentos', {
        cookie: adminCookie,
        body: { patientName: 'Paciente Lembrete', patientPhone: '11955554444', procedureId: procedure.id, dentistId: dentist.id, date, time: '09:00' },
      });
      assert.equal(res.status, 201);
      const { id } = (await res.json()) as { id: string };
      await new Promise((resolve) => setTimeout(resolve, 800));

      const outbound = await prisma.outboundMessage.findMany({ where: { appointmentId: id } });
      const kinds = outbound.map((m) => m.kind).sort();
      assert.deepEqual(kinds, ['confirmacao', 'lembrete_24h']);
      const reminder = outbound.find((m) => m.kind === 'lembrete_24h')!;
      assert.match(reminder.content, /vai conseguir comparecer/);
      assert.ok(!/CONFIRMO|⏰|✅ Consulta/.test(reminder.content));

      // A consulta perdida recebeu o aviso de falta (uma vez só).
      assert.equal(await prisma.outboundMessage.count({ where: { appointmentId: past.id, kind: 'falta' } }), 1);

      // A Bia desmarca durante a conversa: sem a mensagem automática de cancelamento.
      const { cancelAppointment } = await import('../src/modules/agenda/agenda.service.js');
      await cancelAppointment(id, 'Paciente avisou que não vai', { silent: true });
      await new Promise((resolve) => setTimeout(resolve, 500));
      const after = await prisma.outboundMessage.findMany({ where: { appointmentId: id } });
      assert.equal(after.filter((m) => m.kind === 'cancelamento').length, 0);
      assert.ok(after.filter((m) => m.kind === 'lembrete_24h').every((m) => m.status === 'cancelada'));
    } finally {
      stopAutomaticMessages();
    }
  });
});

describe('sessões e auditoria', () => {
  test('nova senha definida pelo administrador derruba o login antigo', async () => {
    const victim = await prisma.adminUser.findUniqueOrThrow({ where: { email: 'recep@teste.local' } });
    const before = (await login('recep@teste.local', 'recepcao')).cookie!;
    assert.equal((await call('GET', '/api/agenda', { cookie: before })).status, 200);
    const res = await call('PUT', `/api/admin/equipe/${victim.id}/senha`, { cookie: adminCookie, body: { password: 'OutraSenha456' } });
    assert.equal(res.status, 200);
    assert.equal((await call('GET', '/api/agenda', { cookie: before })).status, 401);
  });

  test('sair invalida o login', async () => {
    const { cookie } = await login('admin@teste.local', 'administrador');
    await call('POST', '/api/auth/logout', { cookie, body: {} });
    assert.equal((await call('GET', '/api/agenda', { cookie })).status, 401);
  });

  test('tentativas recusadas ficam registradas na auditoria', async () => {
    const actions = (await prisma.auditLog.findMany({ select: { action: true } })).map((a) => a.action);
    assert.ok(actions.includes('login.falha'));
    assert.ok(actions.includes('acesso.negado'));
    assert.ok(actions.includes('equipe.senha-redefinida'));
  });

  test('muitas tentativas de senha são bloqueadas', async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await login('alvo@teste.local', 'administrador', `chute${i}`)).status;
    assert.equal(last, 429);
  });
});
