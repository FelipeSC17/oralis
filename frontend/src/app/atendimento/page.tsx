import { AtendimentoView } from '@/components/atendimento/AtendimentoView';
import { PageHeader } from '@/components/ui/PageHeader';

export default function AtendimentoPage() {
  return (
    <>
      <PageHeader title="Conversas WhatsApp" description="Acompanhe a Bia falando com os pacientes reais e assuma quando precisar" />
      <AtendimentoView channel="whatsapp" emptyMessage="Nenhuma conversa pelo WhatsApp ainda. Elas aparecem aqui assim que um paciente escrever para o número da clínica." />
    </>
  );
}
