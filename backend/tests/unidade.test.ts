// Testes das regras puras (sem banco nem servidor).
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.APP_SECRET ??= 'x'.repeat(64);

const { normalizePhone, phoneVariants, sanitizeText } = await import('../src/lib/text.js');
const { normalizeMessage } = await import('../src/modules/whatsapp/message.parser.js');
const { toTurns } = await import('../src/modules/bia/bia.shared.js');

test('telefone: aceita DDD + número e acrescenta o 55', () => {
  assert.equal(normalizePhone('(11) 98888-7777'), '5511988887777');
  assert.equal(normalizePhone('1188887777'), '551188887777');
  assert.equal(normalizePhone('123'), null);
});

test('telefone: reconhece o mesmo celular com e sem o nono dígito', () => {
  assert.deepEqual(phoneVariants('5511988887777'), ['5511988887777', '551188887777']);
  assert.deepEqual(phoneVariants('551188887777'), ['551188887777', '5511988887777']);
  // Fixo (começa com 2 a 5) não ganha nono dígito.
  assert.deepEqual(phoneVariants('551133334444'), ['551133334444']);
});

test('texto: remove caracteres de controle e limita o tamanho', () => {
  assert.equal(sanitizeText('  oi\u0000\u0007 '), 'oi');
  assert.equal(sanitizeText('a'.repeat(50), 10), 'a'.repeat(10));
  assert.equal(sanitizeText(42), null);
});

test('WhatsApp: conta @lid usa o número real do campo alternativo', () => {
  const base = { message: { conversation: 'oi' }, messageTimestamp: 1 };
  const lid = normalizeMessage('i', { ...base, key: { remoteJid: '999@lid', fromMe: false, id: 'a', senderPn: '5511988887777@s.whatsapp.net' } });
  assert.equal(lid.phone, '5511988887777');
  const semNumero = normalizeMessage('i', { ...base, key: { remoteJid: '999@lid', fromMe: false, id: 'b' } });
  assert.equal(semNumero.phone, '');
});

test('Bia: histórico começa pelo paciente e marca a fala da recepção', () => {
  const turns = toTurns([
    { role: 'bia', content: 'Olá' },
    { role: 'paciente', content: 'Oi' },
    { role: 'atendente', content: 'Aqui é a recepção' },
    { role: 'sistema', content: 'A recepção assumiu' },
  ]);
  assert.equal(turns[0]?.role, 'user');
  assert.ok(turns.some((t) => t.text.startsWith('[Mensagem da recepção]')));
  assert.ok(!turns.some((t) => t.text.includes('A recepção assumiu')));
});

test('Bia: reconhece quando o paciente pede uma pessoa (e não confunde com perguntas comuns)', async () => {
  const { asksForHuman } = await import('../src/modules/conversas/conversas.service.js');
  for (const yes of ['Quero falar com uma pessoa, por favor', 'Posso falar com a recepcionista?', 'chama um atendente', 'quero atendimento humano', 'Me passa pra alguém da recepção']) {
    assert.ok(asksForHuman(yes), yes);
  }
  for (const no of ['Vc é humano?', 'Quanto custa a limpeza?', 'Quero marcar uma consulta', 'A dentista atende sábado?']) {
    assert.ok(!asksForHuman(no), no);
  }
});

test('LGPD: a Bia só fala de privacidade se o paciente perguntar, com o link da página pública', async () => {
  const { buildSystemPrompt } = await import('../src/modules/bia/bia.prompt.js');
  const prompt = buildSystemPrompt(
    { name: 'Clínica Teste', hours: [], dentists: [], procedures: [] } as never,
    { name: 'Clínica Teste', address: '', phone: '', whatsapp: '', payment: { pix: '', cards: '', other: '' }, emergencyGuidance: '', insurances: [] },
  );
  assert.match(prompt, /Privacidade\/LGPD só se o paciente perguntar/);
  assert.match(prompt, /\/privacidade/);
});

test('Bia: rótulos internos do histórico nunca chegam ao paciente', async () => {
  const { cleanReply } = await import('../src/modules/conversas/conversas.service.js');
  assert.equal(
    cleanReply('Marquei para quarta, 11/11, às 15:00.\n[Mensagem automática da clínica] Oi, Carla! Sua consulta ficou marcada ✅'),
    'Marquei para quarta, 11/11, às 15:00.',
  );
  assert.equal(cleanReply('[Mensagem da recepção] Oi! Tudo certo.'), 'Oi! Tudo certo.');
  assert.equal(cleanReply('Sem rótulo nenhum.'), 'Sem rótulo nenhum.');
});

test('Bia: instruções curtas e presas à odontologia', async () => {
  const { buildSystemPrompt } = await import('../src/modules/bia/bia.prompt.js');
  const prompt = buildSystemPrompt(
    { name: 'Clínica Teste', hours: [], dentists: [], procedures: [] } as never,
    { name: 'Clínica Teste', address: '', phone: '', whatsapp: '', payment: { pix: '', cards: '', other: '' }, emergencyGuidance: '', insurances: [] },
  );
  assert.match(prompt, /ESCOPO \(obrigatório\)/);
  assert.match(prompt, /Nunca escreva código, receitas, cálculos/);
  assert.match(prompt, /Nunca diga que vai consultar/);
  // Cada caractere vai em toda mensagem: as regras (sem o catálogo) cabem em ~5 mil caracteres.
  assert.ok(prompt.length < 5500, `instruções com ${prompt.length} caracteres`);
});

test('Bia: várias mensagens seguidas do paciente viram um turno só', () => {
  const turns = toTurns([
    { role: 'bia', content: 'Olá' },
    { role: 'paciente', content: 'Oi' },
    { role: 'paciente', content: 'Quanto custa a limpeza?' },
  ]);
  assert.equal(turns.length, 3);
  assert.equal(turns.at(-1)?.role, 'user');
  assert.equal(turns.at(-1)?.text, 'Oi\nQuanto custa a limpeza?');
});
