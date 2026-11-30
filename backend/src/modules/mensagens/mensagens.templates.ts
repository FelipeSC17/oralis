import { addDays, todayInClinic, toClinicDateTime, weekdayOf } from '../../lib/time.js';
import type { ClinicProfile } from '../settings/settings.service.js';
import type { OutboundKind } from './mensagens.constants.js';

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export interface TemplateData {
  patientName: string;
  procedure: string;
  dentist: string;
  startsAt: Date;
}

const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

/** "sexta-feira, 30/10" */
function dayLabel(date: string) {
  const [, m, d] = date.split('-');
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m}`;
}

/** "hoje", "amanhã (sexta-feira, 30/10)" ou "na sexta-feira, 30/10" — calculado na hora do envio. */
function relativeDay(date: string) {
  const today = todayInClinic();
  if (date === today) return 'hoje';
  if (date === addDays(today, 1)) return `amanhã (${dayLabel(date)})`;
  if (date === addDays(today, -1)) return 'ontem';
  return `na ${dayLabel(date)}`;
}

/**
 * Textos das mensagens automáticas. Escritos como uma recepcionista escreveria no WhatsApp:
 * curtos, sem cabeçalho de robô. As respostas do paciente caem na conversa e a Bia continua dali.
 */
export function renderMessage(kind: OutboundKind, data: TemplateData, clinic: ClinicProfile): string {
  const { date, time } = toClinicDateTime(data.startsAt);
  const name = firstName(data.patientName);

  switch (kind) {
    case 'confirmacao':
      return (
        `Oi, ${name}! Sua consulta de ${data.procedure} com ${data.dentist} ficou marcada para ${dayLabel(date)}, às ${time} ✅\n\n` +
        `📍 ${clinic.address}\n\n` +
        `Um dia antes eu te mando uma mensagem para confirmar. Se precisar mudar, é só me chamar por aqui 😊`
      );
    case 'remarcacao':
      return `Oi, ${name}! Prontinho, sua consulta de ${data.procedure} agora é ${dayLabel(date)}, às ${time}, com ${data.dentist} 😊`;
    case 'cancelamento':
      return `Oi, ${name}. Sua consulta de ${data.procedure} de ${dayLabel(date)}, às ${time}, foi cancelada. Quando quiser marcar de novo, é só me chamar 💜`;
    case 'lembrete_24h':
      return (
        `Oi, ${name}! Tudo bem? Passando para lembrar da sua consulta de ${data.procedure} com ${data.dentist} ${relativeDay(date)}, às ${time}.\n\n` +
        `Você vai conseguir comparecer? 😊`
      );
    case 'lembrete_12h':
      return (
        `Oi, ${name}! Sua consulta de ${data.procedure} é ${relativeDay(date)}, às ${time}, com ${data.dentist}.\n\n` +
        `Você consegue vir? Me responde aqui para eu confirmar, ou se preferir eu vejo outro horário para você.`
      );
    case 'lembrete_2h':
      return `Oi, ${name}! Te esperamos ${relativeDay(date)}, às ${time}, para ${data.procedure} com ${data.dentist} 😊\n📍 ${clinic.address}`;
    case 'falta':
      return (
        `Oi, ${name}! Vi aqui que você não conseguiu vir na consulta de ${data.procedure} ${relativeDay(date)}, às ${time}. Está tudo bem?\n\n` +
        `Se quiser, já vejo um novo horário para você 😊`
      );
  }
}
