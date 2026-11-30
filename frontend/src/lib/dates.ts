/**
 * Datas "YYYY-MM-DD" e horários "HH:mm" já chegam no fuso da clínica pelo backend,
 * então aqui só fazemos aritmética de calendário (em UTC, sem conversão de fuso).
 */

function toUtcDate(date: string): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(date: string, days: number): string {
  const d = toUtcDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function startOfWeek(date: string): string {
  return addDays(date, -((toUtcDate(date).getUTCDay() + 6) % 7));
}

export function timeToMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const weekdayShort = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayShortMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "seg." */
export const formatWeekday = (date: string) => weekdayShort.format(toUtcDate(date)).replace('.', '');
/** "03/11" */
export const formatDayMonth = (date: string) => dayMonth.format(toUtcDate(date));
/** "segunda-feira, 3 de novembro" */
export const formatLongDate = (date: string) => longDate.format(toUtcDate(date));

/** "26 out – 1 nov de 2026" */
export function formatWeekRange(start: string): string {
  const end = addDays(start, 6);
  const fmt = (date: string) => dayShortMonth.format(toUtcDate(date)).replace('.', '').replace(' de ', ' ');
  return `${fmt(start)} – ${fmt(end)} de ${toUtcDate(end).getUTCFullYear()}`;
}

const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "Outubro, 2026" */
export function formatMonthYear(date: string): string {
  const [month = '', year = ''] = monthYear.format(toUtcDate(date)).split(' de ');
  return `${month.charAt(0).toUpperCase()}${month.slice(1)}, ${year}`;
}

/** "agora", "há 5 min", "há 2 h", "ontem", "12/10" */
export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  if (hours < 48) return 'ontem';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/** "Maria Oliveira" → "MO" */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ''}${parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : ''}`.toUpperCase();
}

/** 5511987654321 → (11) 98765-4321 */
export function formatPhone(phone: string): string {
  const local = phone.startsWith('55') ? phone.slice(2) : phone;
  const match = /^(\d{2})(\d{4,5})(\d{4})$/.exec(local);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone;
}

export function formatPrice(cents: number, from: boolean): string {
  if (cents === 0) return 'Gratuito';
  const value = (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return from ? `a partir de ${value}` : value;
}
