import type { Request, Response } from 'express';
import { conversationIdSchema, listConversationsSchema, sendMessageSchema, startConversationSchema } from './conversas.schemas.js';
import { audit } from '../auditoria/auditoria.service.js';
import * as conversas from './conversas.service.js';

export async function listConversations(req: Request, res: Response) {
  const { canal } = listConversationsSchema.parse(req.query);
  res.json(await conversas.listConversations(canal));
}

export async function startConversation(req: Request, res: Response) {
  const input = startConversationSchema.parse(req.body);
  res.status(201).json(await conversas.startConversation(input));
}

export async function getConversation(req: Request, res: Response) {
  const { id } = conversationIdSchema.parse(req.params);
  res.json(await conversas.getConversation(id));
}

export async function sendMessage(req: Request, res: Response) {
  const { id } = conversationIdSchema.parse(req.params);
  const { content } = sendMessageSchema.parse(req.body);
  res.status(201).json(await conversas.receiveSimulatorMessage(id, content));
}

export async function sendAttendantMessage(req: Request, res: Response) {
  const { id } = conversationIdSchema.parse(req.params);
  const { content } = sendMessageSchema.parse(req.body);
  res.status(201).json(await conversas.sendAttendantMessage(id, content));
}

export function changeStatus(change: conversas.StatusChange) {
  return async (req: Request, res: Response) => {
    const { id } = conversationIdSchema.parse(req.params);
    const conversation = await conversas.changeConversationStatus(id, change);
    await audit(req, { action: `conversa.${change}`, target: id });
    res.json(conversation);
  };
}
