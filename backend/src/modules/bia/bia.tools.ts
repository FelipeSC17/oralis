import { z } from 'zod/v4';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { sanitizeText } from '../../lib/text.js';
import { addDays, isValidDate, weekdayOf } from '../../lib/time.js';
import * as agenda from '../agenda/agenda.service.js';
import type { ResponderContext } from '../conversas/responder.js';

const log = logger.child({ module: 'bia-tools' });

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const dateField = z
  .string()
  .refine(isValidDate, 'Data inválida, use AAAA-MM-DD')
  .describe('Data no formato AAAA-MM-DD');
const timeField = z
  .string()
  .regex(/^([01]\d|2[0-3]):(00|30)$/, 'Horário inválido, use HH:00 ou HH:30')
  .describe('Horário no formato HH:MM (de 30 em 30 minutos)');
const idField = (what: string) => z.string().min(1).max(40).describe(`id ${what}`);

/** Resumo enxuto de uma consulta para a IA ler. */
function describe(a: Awaited<ReturnType<typeof agenda.createAppointment>>) {
  return {
    consulta_id: a.id,
    data: a.date,
    dia_semana: WEEKDAYS[weekdayOf(a.date)],
    horario: `${a.start}–${a.end}`,
    procedimento: a.procedure.name,
    dentista: a.dentist.name,
    status: a.status,
  };
}

/**
 * Executa a ação e transforma erros de regra (horário ocupado, fora do expediente...)
 * em texto para a Bia explicar ao paciente. Erros inesperados também viram texto,
 * sem detalhes internos.
 */
async function safely(tool: string, action: () => Promise<unknown>): Promise<string> {
  try {
    const result = await action();
    log.info({ tool }, 'Ferramenta executada');
    return JSON.stringify(result);
  } catch (err) {
    if (err instanceof AppError) {
      log.info({ tool, reason: err.message }, 'Ferramenta recusada pela regra da agenda');
      return `ERRO: ${err.message}`;
    }
    log.error({ err, tool }, 'Falha inesperada na ferramenta');
    return 'ERRO: falha interna ao acessar a agenda. Peça desculpas e sugira contato com a recepção.';
  }
}

/**
 * Uma ferramenta da Bia, no formato neutro: serve tanto para o Gemini quanto para o Claude.
 * `inputSchema` descreve e valida o que a IA precisa mandar; `run` executa e devolve texto.
 */
export interface BiaTool<S extends z.ZodObject = z.ZodObject> {
  name: string;
  description: string;
  inputSchema: S;
  run: (input: z.infer<S>) => Promise<string>;
}

const defineTool = <S extends z.ZodObject>(tool: BiaTool<S>): BiaTool<S> => tool;

/**
 * Ferramentas que a Bia pode usar. Todas passam pelas mesmas regras da agenda
 * usadas pela recepção. O paciente vem da conversa (nunca da IA), então a Bia
 * só consegue ver e alterar as consultas de quem está conversando com ela.
 */
export function createBiaTools({ patient, test, requestHandoff }: ResponderContext): BiaTool[] {
  const assertOwner = async (appointmentId: string) => {
    if ((await agenda.getAppointmentPatientId(appointmentId)) !== patient.id) {
      throw new AppError('Consulta não encontrada para este paciente', 404);
    }
  };

  return [
    defineTool({
      name: 'chamar_recepcao',
      description:
        'Passa a conversa para uma pessoa da recepção. Use SOMENTE quando o paciente pedir para falar com uma pessoa, ' +
        'atendente, recepcionista ou humano. Nunca use por conta própria.',
      inputSchema: z.object({ motivo: z.string().max(200).optional().describe('O que o paciente pediu, em poucas palavras') }),
      run: async (input) => {
        requestHandoff?.(sanitizeText(input.motivo, 200) ?? undefined);
        log.info({ tool: 'chamar_recepcao' }, 'Paciente pediu para falar com a recepção');
        return 'OK: a recepção foi avisada e vai continuar por aqui. Diga ao paciente, em uma frase, que uma pessoa da equipe já vai responder.';
      },
    }),

    defineTool({
      name: 'consultar_horarios_livres',
      description:
        'Lista os horários livres para um procedimento a partir de uma data, por até 7 dias seguidos. ' +
        'Cada horário traz os ids dos dentistas disponíveis. Dias sem horários (clínica fechada ou lotada) não aparecem.',
      inputSchema: z.object({
        procedimento_id: idField('do procedimento'),
        data_inicial: dateField,
        dias: z.number().int().min(1).max(7).default(3).describe('Quantos dias consultar a partir da data inicial'),
        dentista_id: idField('do dentista (opcional, para filtrar)').optional(),
      }),
      run: (input) =>
        safely('consultar_horarios_livres', async () => {
          const days = [];
          for (let i = 0; i < input.dias; i++) {
            const date = addDays(input.data_inicial, i);
            const result = await agenda.getAvailability({
              date,
              procedureId: input.procedimento_id,
              dentistId: input.dentista_id,
            });
            if (result.slots.length > 0) {
              days.push({
                data: date,
                dia_semana: WEEKDAYS[weekdayOf(date)],
                horarios: result.slots.map((s) => ({ horario: s.time, dentistas: s.dentistIds })),
              });
            }
          }
          return days.length > 0 ? days : 'Nenhum horário livre neste período. Sugira outras datas.';
        }),
    }),

    defineTool({
      name: 'agendar_consulta',
      description:
        'Marca uma consulta para o paciente desta conversa. Use somente depois que o paciente confirmar procedimento, dentista, dia e horário.',
      inputSchema: z.object({
        procedimento_id: idField('do procedimento'),
        dentista_id: idField('do dentista'),
        data: dateField,
        horario: timeField,
        observacoes: z.string().max(300).optional().describe('Resumo da triagem (queixa, preferências)'),
      }),
      run: (input) =>
        safely('agendar_consulta', async () =>
          describe(
            await agenda.createAppointment({
              patientName: patient.name,
              patientPhone: patient.phone,
              procedureId: input.procedimento_id,
              dentistId: input.dentista_id,
              date: input.data,
              time: input.horario,
              notes: sanitizeText(input.observacoes, 300) ?? undefined,
              source: 'bia',
              isTest: test ?? false,
            }),
          ),
        ),
    }),

    defineTool({
      name: 'listar_minhas_consultas',
      description:
        'Lista as consultas do paciente desta conversa (com o consulta_id de cada uma): as próximas marcadas e as ' +
        'dos últimos 7 dias em que ele não compareceu (status "faltou", ou "agendado/confirmado" com data já passada).',
      inputSchema: z.object({}),
      run: () =>
        safely('listar_minhas_consultas', async () => {
          const [upcoming, missed] = await Promise.all([
            agenda.listUpcomingForPatient(patient.id),
            agenda.listRecentMissedForPatient(patient.id),
          ]);
          if (upcoming.length === 0 && missed.length === 0) return 'O paciente não tem consultas marcadas.';
          return { proximas: upcoming.map(describe), nao_compareceu: missed.map(describe) };
        }),
    }),

    defineTool({
      name: 'remarcar_consulta',
      description:
        'Muda a data/horário (e opcionalmente o dentista) de uma consulta do paciente. Confira antes os horários livres e confirme com o paciente.',
      inputSchema: z.object({
        consulta_id: idField('da consulta'),
        data: dateField,
        horario: timeField,
        dentista_id: idField('do novo dentista (opcional)').optional(),
      }),
      run: (input) =>
        safely('remarcar_consulta', async () => {
          await assertOwner(input.consulta_id);
          return describe(
            await agenda.rescheduleAppointment(input.consulta_id, {
              date: input.data,
              time: input.horario,
              dentistId: input.dentista_id,
            }),
          );
        }),
    }),

    defineTool({
      name: 'confirmar_consulta',
      description:
        'Confirma a presença do paciente em uma consulta já marcada (ex.: ele respondeu "CONFIRMO" a um lembrete). ' +
        'Use listar_minhas_consultas antes se não souber qual consulta é.',
      inputSchema: z.object({ consulta_id: idField('da consulta') }),
      run: (input) =>
        safely('confirmar_consulta', async () => {
          await assertOwner(input.consulta_id);
          return describe(await agenda.confirmAppointment(input.consulta_id));
        }),
    }),

    defineTool({
      name: 'cancelar_consulta',
      description:
        'Desmarca uma consulta do paciente (libera o horário na agenda). Use quando ele confirmar que não vai ou pedir para desmarcar. ' +
        'O paciente não recebe mensagem automática: você mesma avisa na conversa.',
      inputSchema: z.object({
        consulta_id: idField('da consulta'),
        motivo: z.string().max(300).optional().describe('Motivo informado pelo paciente'),
      }),
      run: (input) =>
        safely('cancelar_consulta', async () => {
          await assertOwner(input.consulta_id);
          return describe(
            await agenda.cancelAppointment(input.consulta_id, sanitizeText(input.motivo, 300) ?? undefined, { silent: true }),
          );
        }),
    }),
  ];
}
