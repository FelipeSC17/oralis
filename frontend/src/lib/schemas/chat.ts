import { z } from 'zod';

export const messageRoleSchema = z.enum(['paciente', 'bia', 'atendente', 'sistema', 'automatica']);

export const chatMessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  role: messageRoleSchema,
  content: z.string().max(4000),
  createdAt: z.string(),
  date: z.string(),
  time: z.string(),
});

export const conversationSchema = z.object({
  id: z.string(),
  channel: z.enum(['simulador', 'whatsapp']),
  status: z.enum(['bia', 'humano', 'encerrada']),
  lastMessageAt: z.string(),
  patient: z.object({ id: z.string(), name: z.string(), phone: z.string() }),
  messages: z.array(chatMessageSchema),
});

/** Item da lista de conversas (última mensagem de cada uma). */
export const conversationListSchema = z.array(
  conversationSchema.omit({ messages: true }).extend({ lastMessage: chatMessageSchema.nullable() }),
);

export type ConversationListItem = z.infer<typeof conversationListSchema>[number];

export const typingSchema = z.object({ conversationId: z.string(), typing: z.boolean() });

export const conversationStatusSchema = z.object({
  conversationId: z.string(),
  status: conversationSchema.shape.status,
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type Conversation = z.infer<typeof conversationSchema>;
