import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api';
import {
  adminDentistSchema,
  adminProcedureSchema,
  adminUserSchema,
  aiSettingsSchema,
  auditEntrySchema,
  authStatusSchema,
  authUserSchema,
  clinicFormSchema,
  dayHoursSchema,
  insuranceSchema,
  okSchema,
  whatsappQrSchema,
  whatsappStatusSchema,
  type ClinicForm,
  type DayHours,
  type StaffRole,
} from '@/lib/schemas/admin';

type ProcedureInput = { name: string; description: string; durationMinutes: number; priceCents: number; priceFrom: boolean; active: boolean };
type DentistInput = { name: string; specialty: string; color: string; active: boolean };
export type AiInput = {
  provider: 'auto' | 'gemini' | 'openai' | 'grok' | 'deepseek' | 'claude';
  geminiModel: string;
  claudeModel: string;
  claudeEffort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  openaiModel: string;
  grokModel: string;
  deepseekModel: string;
  /** ausente = manter; null = apagar; texto = nova chave */
  geminiApiKey?: string | null;
  anthropicApiKey?: string | null;
  openaiApiKey?: string | null;
  grokApiKey?: string | null;
  deepseekApiKey?: string | null;
};

const id = (value: string) => encodeURIComponent(value);

/** Chamadas do painel do administrador (o login vai no cookie). */
export const adminApi = {
  status: () => apiGet('/api/auth/status', authStatusSchema),
  setup: (input: { name: string; email: string; password: string }) =>
    apiSend('POST', '/api/auth/setup', input, authUserSchema),
  login: (input: { email: string; password: string; role: StaffRole }) => apiSend('POST', '/api/auth/login', input, authUserSchema),
  logout: () => apiSend('POST', '/api/auth/logout', {}, okSchema),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    apiSend('POST', '/api/auth/senha', input, okSchema),

  clinic: () => apiGet('/api/admin/clinica', clinicFormSchema),
  saveClinic: (input: ClinicForm) => apiSend('PUT', '/api/admin/clinica', input, okSchema),

  procedures: () => apiGet('/api/admin/procedimentos', z.array(adminProcedureSchema)),
  createProcedure: (input: ProcedureInput) => apiSend('POST', '/api/admin/procedimentos', input, adminProcedureSchema),
  updateProcedure: (pid: string, input: ProcedureInput) =>
    apiSend('PUT', `/api/admin/procedimentos/${id(pid)}`, input, adminProcedureSchema),

  dentists: () => apiGet('/api/admin/dentistas', z.array(adminDentistSchema)),
  createDentist: (input: DentistInput) => apiSend('POST', '/api/admin/dentistas', input, adminDentistSchema),
  updateDentist: (did: string, input: DentistInput) =>
    apiSend('PUT', `/api/admin/dentistas/${id(did)}`, input, adminDentistSchema),

  hours: () => apiGet('/api/admin/horarios', z.array(dayHoursSchema)),
  saveHours: (days: DayHours[]) => apiSend('PUT', '/api/admin/horarios', days, z.array(dayHoursSchema)),

  insurances: () => apiGet('/api/admin/convenios', z.array(insuranceSchema)),
  createInsurance: (name: string) => apiSend('POST', '/api/admin/convenios', { name, active: true }, insuranceSchema),
  updateInsurance: (iid: string, input: { name: string; active: boolean }) =>
    apiSend('PUT', `/api/admin/convenios/${id(iid)}`, input, insuranceSchema),
  deleteInsurance: (iid: string) => apiSend('DELETE', `/api/admin/convenios/${id(iid)}`, {}, okSchema),

  staff: () => apiGet('/api/admin/equipe', z.array(adminUserSchema)),
  createStaff: (input: { name: string; email: string; password: string; role: StaffRole }) =>
    apiSend('POST', '/api/admin/equipe', input, adminUserSchema),
  resetStaffPassword: (uid: string, password: string) =>
    apiSend('PUT', `/api/admin/equipe/${id(uid)}/senha`, { password }, okSchema),
  deleteStaff: (uid: string) => apiSend('DELETE', `/api/admin/equipe/${id(uid)}`, {}, okSchema),

  whatsapp: () => apiGet('/api/admin/whatsapp', whatsappStatusSchema),
  whatsappQr: () => apiSend('POST', '/api/admin/whatsapp/qrcode', {}, whatsappQrSchema),
  searchPatients: (term: string) =>
    apiGet(
      `/api/admin/pacientes?busca=${encodeURIComponent(term)}`,
      z.array(z.object({ id: z.string(), name: z.string(), phone: z.string(), appointments: z.number(), conversations: z.number() })),
    ),
  exportPatient: (id: string) => apiGet(`/api/admin/pacientes/${encodeURIComponent(id)}/exportar`, z.record(z.string(), z.unknown())),
  erasePatient: (id: string) =>
    apiSend('DELETE', `/api/admin/pacientes/${encodeURIComponent(id)}`, {}, z.object({ conversations: z.number(), outbound: z.number(), cancelled: z.number() })),
  clearSimulator: () =>
    apiSend('POST', '/api/admin/simulador/limpar', {}, z.object({ appointments: z.number(), conversations: z.number(), patients: z.number() })),
  whatsappLogout: () => apiSend('POST', '/api/admin/whatsapp/desconectar', {}, whatsappStatusSchema),

  audit: () => apiGet('/api/admin/auditoria', z.array(auditEntrySchema)),

  ai: () => apiGet('/api/admin/ia', aiSettingsSchema),
  saveAi: (input: AiInput) => apiSend('PUT', '/api/admin/ia', input, aiSettingsSchema),
};
