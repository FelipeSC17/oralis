import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { rateLimit } from '../../lib/rate-limit.js';
import { sanitizeText } from '../../lib/text.js';
import { audit } from '../auditoria/auditoria.service.js';
import { getClinicProfile } from '../settings/settings.service.js';

export const TICKET_TYPES = ['erro', 'duvida', 'sugestao', 'outro'] as const;
export const TICKET_URGENCIES = ['baixa', 'media', 'alta'] as const;

const text = (max: number) => z.string().transform((v) => sanitizeText(v, max) ?? '');

const ticketSchema = z.object({
  tipo: z.enum(TICKET_TYPES, { error: 'Escolha o tipo do chamado' }),
  area: text(60).refine((v) => v.length >= 2, 'Diga em qual tela aconteceu'),
  urgencia: z.enum(TICKET_URGENCIES, { error: 'Escolha a urgência' }),
  descricao: text(1500).refine((v) => v.length >= 10, 'Descreva o que aconteceu (pelo menos 10 letras)'),
  contato: text(120).optional(),
  navegador: text(200).optional(),
});

function serialize(t: Awaited<ReturnType<typeof prisma.supportTicket.create>>) {
  return {
    id: t.id,
    numero: t.numero,
    codigo: `OS-${String(t.numero).padStart(4, '0')}`,
    tipo: t.tipo,
    area: t.area,
    urgencia: t.urgencia,
    descricao: t.descricao,
    contato: t.contato,
    status: t.status,
    userName: t.userName,
    role: t.role,
    createdAt: t.createdAt.toISOString(),
  };
}

/** Chamados de suporte: qualquer pessoa da equipe abre e vê o histórico da clínica. */
export const suporteRouter = Router();

suporteRouter.get('/suporte', async (_req, res) => {
  const [tickets, clinic] = await Promise.all([
    prisma.supportTicket.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    getClinicProfile(),
  ]);
  res.json({ clinica: clinic.name, chamados: tickets.map(serialize) });
});

// Freio contra cliques repetidos: no máximo 10 chamados a cada 10 minutos por IP.
suporteRouter.post(
  '/suporte',
  rateLimit({ windowMs: 10 * 60_000, max: 10, message: 'Muitos chamados seguidos. Aguarde alguns minutos.' }),
  async (req, res) => {
    const input = ticketSchema.parse(req.body);
    const user = req.admin!;
    const ticket = await prisma.supportTicket.create({
      data: { ...input, contato: input.contato || null, userId: user.id, userName: user.name, role: user.role },
    });
    await audit(req, { action: 'suporte.chamado-aberto', target: serialize(ticket).codigo, details: { tipo: ticket.tipo } });
    res.status(201).json(serialize(ticket));
  },
);
