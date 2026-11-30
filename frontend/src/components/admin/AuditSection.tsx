'use client';

import { RotateCcw } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { button, chip } from '@/lib/ui';
import { LoadState, SectionHeader, useAdminResource } from './shared';

/** Nomes amigáveis das ações gravadas pelo servidor. */
const ACTION_LABEL: Record<string, string> = {
  'login.sucesso': 'Entrou no sistema',
  'login.falha': 'Tentativa de login recusada',
  logout: 'Saiu do sistema',
  'acesso.negado': 'Tentou abrir área do administrador',
  'senha.alterada': 'Trocou a própria senha',
  'conta.primeiro-admin': 'Criou o primeiro administrador',
  'equipe.criada': 'Criou uma conta da equipe',
  'equipe.senha-redefinida': 'Definiu nova senha de alguém da equipe',
  'equipe.removida': 'Removeu uma conta da equipe',
  'clinica.alterada': 'Alterou os dados da clínica',
  'procedimento.criado': 'Criou um procedimento',
  'procedimento.alterado': 'Alterou um procedimento ou preço',
  'dentista.criado': 'Cadastrou um dentista',
  'dentista.alterado': 'Alterou um dentista',
  'horarios.alterados': 'Alterou o horário de funcionamento',
  'convenio.criado': 'Cadastrou um convênio',
  'convenio.alterado': 'Alterou um convênio',
  'convenio.removido': 'Removeu um convênio',
  'ia.alterada': 'Alterou a configuração da IA',
  'whatsapp.qrcode-gerado': 'Gerou o QR Code do WhatsApp',
  'consulta.criada': 'Marcou uma consulta',
  'consulta.remarcada': 'Remarcou uma consulta',
  'consulta.confirmada': 'Confirmou uma consulta',
  'consulta.cancelada': 'Cancelou uma consulta',
  'consulta.compareceu': 'Registrou comparecimento',
  'consulta.faltou': 'Registrou falta',
  'conversa.assumir': 'Assumiu uma conversa',
  'conversa.devolver': 'Devolveu uma conversa à Bia',
  'conversa.encerrar': 'Encerrou uma conversa',
};

const ALERT_ACTIONS = new Set(['login.falha', 'acesso.negado']);

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Histórico das ações da equipe, só para leitura. */
export function AuditSection() {
  const { data, error, reload } = useAdminResource(adminApi.audit);

  return (
    <section>
      <SectionHeader
        title="Registro de atividades"
        description="Quem fez o quê e quando. Senhas e chaves nunca aparecem aqui. Mostra as 200 ações mais recentes."
        actions={
          <button type="button" onClick={reload} className={button.ghost}>
            <RotateCcw className="size-4" aria-hidden />
            Atualizar
          </button>
        }
      />
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center text-sm text-ink-3 ring-1 ring-line">Nenhuma atividade registrada ainda.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
          {data.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="w-28 shrink-0 text-xs text-ink-3 tabular">{formatWhen(row.createdAt)}</span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold text-ink">{ACTION_LABEL[row.action] ?? row.action}</span>
                {row.target && <span className="ml-2 break-all text-xs text-ink-3">{row.target}</span>}
              </span>
              <span className="text-xs text-ink-2">{row.userName ?? 'Sem login'}</span>
              {ALERT_ACTIONS.has(row.action) && <span className={`${chip} bg-warn/10 text-warn`}>Atenção</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
