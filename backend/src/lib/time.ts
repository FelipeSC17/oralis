import { env } from '../config/env.js';

/**
 * Utilitários de data/hora no fuso da clínica.
 * No banco tudo fica em UTC; na API e na tela usamos datas "YYYY-MM-DD"
 * e horários "HH:mm" no fuso da clínica (CLINIC_TIMEZONE).
 */

const pad = (n: number) => String(n).padStart(2, '0');

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: env.CLINIC_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function clinicParts(instant: Date) {
  const parts: Record<string, number> = {};
  for (const { type, value } of partsFormatter.formatToParts(instant)) parts[type] = Number(value);
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
  };
}

function parseDate(date: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Data inválida: ${date}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** "08:30" → 510 */
export function timeToMinutes(time: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) throw new Error(`Horário inválido: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 510 → "08:30" */
export function minutesToTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Converte um instante (UTC) para data e hora no fuso da clínica. */
export function toClinicDateTime(instant: Date): { date: string; time: string } {
  const p = clinicParts(instant);
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

/** Diferença (ms) entre o relógio da clínica e o UTC em um dado instante. */
function offsetAt(instantMs: number): number {
  const p = clinicParts(new Date(instantMs));
  const wallClockAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return wallClockAsUtc - Math.floor(instantMs / 60_000) * 60_000;
}

/** Converte data + hora no fuso da clínica para um instante UTC. */
export function fromClinicDateTime(date: string, time: string): Date {
  const [year, month, day] = parseDate(date);
  const minutes = timeToMinutes(time);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, 0, minutes);
  // Segunda passada corrige casos de mudança de horário de verão.
  const firstGuess = wallClockAsUtc - offsetAt(wallClockAsUtc);
  return new Date(wallClockAsUtc - offsetAt(firstGuess));
}

export function todayInClinic(): string {
  return toClinicDateTime(new Date()).date;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** 0 = domingo ... 6 = sábado */
export function weekdayOf(date: string): number {
  const [year, month, day] = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Segunda-feira da semana da data informada. */
export function startOfWeek(date: string): string {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

export function isValidDate(date: string): boolean {
  try {
    const [year, month, day] = parseDate(date);
    const d = new Date(Date.UTC(year, month - 1, day));
    return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  } catch {
    return false;
  }
}
