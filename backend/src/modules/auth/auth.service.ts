import { AppError } from '../../lib/errors.js';
import { hashPassword, hashToken, newSessionToken, verifyPassword } from '../../lib/crypto.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';

const log = logger.child({ module: 'auth' });

/** Quanto tempo um login dura antes de pedir a senha de novo. */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export const STAFF_ROLES = ['administrador', 'recepcao'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export type AdminIdentity = { id: string; name: string; email: string; role: StaffRole };

const toIdentity = (u: { id: string; name: string; email: string; role: string }): AdminIdentity => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role as StaffRole,
});

/** Primeira configuração: só é permitida enquanto não existir nenhum administrador. */
export async function needsSetup(): Promise<boolean> {
  return (await prisma.adminUser.count()) === 0;
}

async function createSession(userId: string) {
  const token = newSessionToken();
  await prisma.adminSession.create({
    data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  return token;
}

export async function setupFirstAdmin(input: { name: string; email: string; password: string }) {
  // Transação: evita que duas pessoas criem o "primeiro" administrador ao mesmo tempo.
  const user = await prisma.$transaction(async (tx) => {
    if ((await tx.adminUser.count()) > 0) throw new AppError('O administrador já foi criado. Faça login.', 409);
    return tx.adminUser.create({
      data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password) },
    });
  });
  log.info({ userId: user.id }, 'Primeiro administrador criado');
  return { user: toIdentity(user), token: await createSession(user.id) };
}

export async function login(email: string, password: string, role: StaffRole) {
  const user = await prisma.adminUser.findUnique({ where: { email } });
  // Mesma mensagem para e-mail inexistente, senha errada ou perfil errado (não revela quem tem conta).
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, 'scrypt$AAAA$AAAA');
  if (!user || !ok || user.role !== role) throw new AppError('E-mail, senha ou perfil incorretos', 401);

  log.info({ userId: user.id, role }, 'Login no painel');
  return { user: toIdentity(user), token: await createSession(user.id) };
}

export async function getSessionUser(token: string | undefined): Promise<AdminIdentity | null> {
  if (!token) return null;
  const session = await prisma.adminSession.findUnique({ where: { id: hashToken(token) }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return toIdentity(session.user);
}

/** Apaga logins vencidos de hora em hora (senão só sairiam quando alguém tentasse usá-los). */
export function startSessionCleanup() {
  const sweep = () =>
    prisma.adminSession
      .deleteMany({ where: { expiresAt: { lte: new Date() } } })
      .catch((err) => log.error({ err }, 'Falha ao limpar logins vencidos'));
  void sweep();
  setInterval(sweep, 60 * 60 * 1000).unref();
}

export async function logout(token: string | undefined) {
  if (token) await prisma.adminSession.deleteMany({ where: { id: hashToken(token) } });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.adminUser.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) throw new AppError('Senha atual incorreta', 400);
  await prisma.$transaction([
    prisma.adminUser.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } }),
    // Troca de senha derruba os outros logins abertos.
    prisma.adminSession.deleteMany({ where: { userId } }),
  ]);
  log.info({ userId }, 'Senha alterada');
  return createSession(userId);
}

// ─── Equipe (só o administrador mexe) ────────────────────────

export async function listStaff() {
  const users = await prisma.adminUser.findMany({ orderBy: [{ role: 'asc' }, { name: 'asc' }] });
  return users.map(toIdentity);
}

export async function createStaff(input: { name: string; email: string; password: string; role: StaffRole }) {
  if (await prisma.adminUser.findUnique({ where: { email: input.email } })) {
    throw new AppError('Já existe uma conta com este e-mail', 409);
  }
  const user = await prisma.adminUser.create({
    data: { name: input.name, email: input.email, role: input.role, passwordHash: await hashPassword(input.password) },
  });
  log.info({ userId: user.id, role: user.role }, 'Conta da equipe criada');
  return toIdentity(user);
}

/** Nova senha definida pelo administrador: derruba os logins abertos dessa pessoa. */
export async function resetStaffPassword(id: string, password: string) {
  const user = await prisma.adminUser.findUnique({ where: { id } });
  if (!user) throw new AppError('Conta não encontrada', 404);
  await prisma.$transaction([
    prisma.adminUser.update({ where: { id }, data: { passwordHash: await hashPassword(password) } }),
    prisma.adminSession.deleteMany({ where: { userId: id } }),
  ]);
}

export async function deleteStaff(id: string, requesterId: string) {
  if (id === requesterId) throw new AppError('Você não pode remover a própria conta', 422);
  const { count } = await prisma.adminUser.deleteMany({ where: { id } });
  if (count === 0) throw new AppError('Conta não encontrada', 404);
}
