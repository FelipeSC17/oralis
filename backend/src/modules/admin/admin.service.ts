import type { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import type { dentistSchema, hoursSchema, insuranceSchema, procedureSchema } from './admin.schemas.js';

const log = logger.child({ module: 'admin' });

/** "Clareamento Dental" → "clareamento-dental" (identificador estável do procedimento). */
function slugify(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'procedimento';
}

async function uniqueSlug(name: string) {
  const base = slugify(name);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await prisma.procedure.findUnique({ where: { slug } }))) return slug;
  }
}

/** Erro de registro duplicado do banco → mensagem amigável. */
function friendlyUnique(err: unknown, message: string): never {
  if (typeof err === 'object' && err && 'code' in err && err.code === 'P2002') throw new AppError(message, 409);
  throw err;
}

const notFound = (what: string) => () => {
  throw new AppError(`${what} não encontrado`, 404);
};

// ─── Procedimentos ───────────────────────────────────────────
// Não se apaga procedimento (há consultas ligadas a ele): desativa-se.

export const listProcedures = () => prisma.procedure.findMany({ orderBy: [{ active: 'desc' }, { name: 'asc' }] });

export async function createProcedure(input: z.infer<typeof procedureSchema>) {
  const created = await prisma.procedure.create({ data: { ...input, slug: await uniqueSlug(input.name) } });
  log.info({ id: created.id }, 'Procedimento criado');
  return created;
}

export async function updateProcedure(id: string, input: z.infer<typeof procedureSchema>) {
  await prisma.procedure.findUniqueOrThrow({ where: { id } }).catch(notFound('Procedimento'));
  // O slug é definido na criação e nunca muda (outras partes do sistema se referem a ele).
  const updated = await prisma.procedure.update({ where: { id }, data: input });
  log.info({ id }, 'Procedimento atualizado');
  return updated;
}

// ─── Dentistas ───────────────────────────────────────────────

export const listDentists = () => prisma.dentist.findMany({ orderBy: [{ active: 'desc' }, { name: 'asc' }] });

export async function createDentist(input: z.infer<typeof dentistSchema>) {
  const created = await prisma.dentist.create({ data: input });
  log.info({ id: created.id }, 'Dentista cadastrado');
  return created;
}

export async function updateDentist(id: string, input: z.infer<typeof dentistSchema>) {
  await prisma.dentist.findUniqueOrThrow({ where: { id } }).catch(notFound('Dentista'));
  const updated = await prisma.dentist.update({ where: { id }, data: input });
  log.info({ id }, 'Dentista atualizado');
  return updated;
}

// ─── Horário de funcionamento ────────────────────────────────

export async function getHours() {
  const rows = await prisma.businessHour.findMany();
  const byDay = new Map(rows.map((r) => [r.weekday, r]));
  return Array.from({ length: 7 }, (_, weekday) => {
    const r = byDay.get(weekday);
    return r
      ? { weekday, open: true, opensAt: r.opensAt, closesAt: r.closesAt, breakStart: r.breakStart, breakEnd: r.breakEnd }
      : { weekday, open: false, opensAt: '08:00', closesAt: '18:00', breakStart: null, breakEnd: null };
  });
}

export async function updateHours(days: z.infer<typeof hoursSchema>) {
  const open = days.filter((d) => d.open);
  await prisma.$transaction([
    prisma.businessHour.deleteMany(),
    prisma.businessHour.createMany({
      data: open.map((d) => ({
        weekday: d.weekday,
        opensAt: d.opensAt,
        closesAt: d.closesAt,
        breakStart: d.breakStart,
        breakEnd: d.breakEnd,
      })),
    }),
  ]);
  log.info({ diasAbertos: open.length }, 'Horário de funcionamento atualizado');
  return getHours();
}

// ─── Convênios ───────────────────────────────────────────────

export const listInsurances = () => prisma.insurance.findMany({ orderBy: { name: 'asc' } });

export async function createInsurance(input: z.infer<typeof insuranceSchema>) {
  return prisma.insurance.create({ data: input }).catch((err) => friendlyUnique(err, 'Esse convênio já está cadastrado'));
}

export async function updateInsurance(id: string, input: z.infer<typeof insuranceSchema>) {
  await prisma.insurance.findUniqueOrThrow({ where: { id } }).catch(notFound('Convênio'));
  return prisma.insurance
    .update({ where: { id }, data: input })
    .catch((err) => friendlyUnique(err, 'Já existe outro convênio com esse nome'));
}

export async function deleteInsurance(id: string) {
  await prisma.insurance.delete({ where: { id } }).catch(notFound('Convênio'));
}
