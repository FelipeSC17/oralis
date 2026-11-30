import { z } from 'zod';

export const staffRoleSchema = z.enum(['administrador', 'recepcao']);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const adminUserSchema = z.object({ id: z.string(), name: z.string(), email: z.string(), role: staffRoleSchema });

export const auditEntrySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  userName: z.string().nullable(),
  role: z.string().nullable(),
  action: z.string(),
  target: z.string().nullable(),
  details: z.string().nullable(),
  ip: z.string().nullable(),
});

export const whatsappStatusSchema = z.object({ configured: z.boolean(), state: z.string() });
export const whatsappQrSchema = z.object({ qrcode: z.string().nullable(), pairingCode: z.string().nullable() });

export const authStatusSchema = z.object({ needsSetup: z.boolean(), user: adminUserSchema.nullable() });
export const authUserSchema = z.object({ user: adminUserSchema });
export const okSchema = z.object({ ok: z.literal(true) });

export const clinicFormSchema = z.object({
  name: z.string(),
  address: z.string(),
  phone: z.string(),
  whatsapp: z.string(),
  paymentPix: z.string(),
  paymentCards: z.string(),
  paymentOther: z.string(),
  emergencyGuidance: z.string(),
});

export const adminProcedureSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  priceFrom: z.boolean(),
  active: z.boolean(),
});

export const DENTIST_COLORS = ['sky', 'emerald', 'amber', 'violet', 'rose'] as const;

export const adminDentistSchema = z.object({
  id: z.string(),
  name: z.string(),
  specialty: z.string(),
  color: z.string(),
  active: z.boolean(),
});

export const dayHoursSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  open: z.boolean(),
  opensAt: z.string(),
  closesAt: z.string(),
  breakStart: z.string().nullable(),
  breakEnd: z.string().nullable(),
});

export const insuranceSchema = z.object({ id: z.string(), name: z.string(), active: z.boolean() });

const keyInfo = z.object({ masked: z.string(), source: z.enum(['painel', 'env']) }).nullable();

export const AI_PROVIDER_IDS = ['gemini', 'openai', 'grok', 'deepseek', 'claude'] as const;
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];

const providerInfo = z.object({ model: z.string(), key: keyInfo });

export const aiSettingsSchema = z.object({
  provider: z.enum(['auto', 'gemini', 'openai', 'grok', 'deepseek', 'claude']),
  active: z.enum(AI_PROVIDER_IDS).nullable(),
  gemini: providerInfo,
  openai: providerInfo,
  grok: providerInfo,
  deepseek: providerInfo,
  claude: providerInfo.extend({ effort: z.enum(['low', 'medium', 'high', 'xhigh', 'max']) }),
});

export type AdminUser = z.infer<typeof adminUserSchema>;
export type ClinicForm = z.infer<typeof clinicFormSchema>;
export type AdminProcedure = z.infer<typeof adminProcedureSchema>;
export type AdminDentist = z.infer<typeof adminDentistSchema>;
export type DayHours = z.infer<typeof dayHoursSchema>;
export type Insurance = z.infer<typeof insuranceSchema>;
export type AiSettings = z.infer<typeof aiSettingsSchema>;
