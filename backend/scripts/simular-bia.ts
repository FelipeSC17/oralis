/**
 * Simula a Bia marcando uma consulta pela API, para testar o tempo real
 * antes de a IA existir (Etapa 5). Uso: npm run simular:bia
 *
 * Escolhe um paciente fictício, um procedimento e o primeiro horário livre
 * a partir de amanhã, e agenda com origem "bia".
 */
const API = (process.env.API_URL ?? 'http://localhost:3333').replace(/\/+$/, '');

const names = ['Camila Rocha', 'Bruno Carvalho', 'Larissa Mendes', 'Thiago Barbosa', 'Patrícia Lopes', 'Gabriel Nunes'];
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = (await response.json().catch(() => null)) as T & { error?: string };
  if (!response.ok) throw new Error(body?.error ?? `Erro ${response.status}`);
  return body;
}

interface Clinic {
  today: string;
  procedures: { id: string; slug: string; name: string }[];
}
interface Availability {
  closed: boolean;
  slots: { time: string; dentistIds: string[] }[];
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const clinic = await api<Clinic>('/api/clinica');
  const procedure = pick(clinic.procedures.filter((p) => ['avaliacao', 'limpeza', 'clareamento'].includes(p.slug)));

  // Procura o primeiro dia (a partir de amanhã) com horário livre, sorteando um dos horários.
  for (let offset = 1; offset <= 14; offset++) {
    const date = addDays(clinic.today, offset);
    const availability = await api<Availability>(
      `/api/agenda/disponibilidade?data=${date}&procedimentoId=${procedure.id}`,
    );
    if (availability.slots.length === 0) continue;

    const slot = pick(availability.slots);
    const name = pick(names);
    const appointment = await api<{ date: string; start: string; dentist: { name: string } }>('/api/agendamentos', {
      method: 'POST',
      body: JSON.stringify({
        patientName: name,
        patientPhone: `11 9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
        procedureId: procedure.id,
        dentistId: pick(slot.dentistIds),
        date,
        time: slot.time,
        source: 'bia',
        notes: 'Agendamento simulado (teste de tempo real)',
      }),
    });

    console.log(
      `✨ Bia agendou: ${name} — ${procedure.name} em ${appointment.date.split('-').reverse().join('/')} ` +
        `às ${appointment.start} com ${appointment.dentist.name}`,
    );
    return;
  }

  console.log('Nenhum horário livre nos próximos 14 dias.');
}

main().catch((err) => {
  console.error(`❌ ${err instanceof Error ? err.message : err}`);
  console.error('   O sistema está ligado? Rode "npm run dev" em outro terminal.');
  process.exitCode = 1;
});
