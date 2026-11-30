import { AgendaView } from '@/components/agenda/AgendaView';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PageHeader } from '@/components/ui/PageHeader';

export default function AgendaPage() {
  return (
    <>
      <PageHeader
        title="Agenda da semana"
        description="Clique em uma consulta para ver detalhes, remarcar ou cancelar. Clique em um horário vazio para agendar."
      />
      <ErrorBoundary name="Agenda">
        <AgendaView />
      </ErrorBoundary>
    </>
  );
}
