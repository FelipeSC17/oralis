import { MensagensView } from '@/components/mensagens/MensagensView';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PageHeader } from '@/components/ui/PageHeader';

export default function MensagensPage() {
  return (
    <>
      <PageHeader
        title="Mensagens enviadas"
        description="Confirmações, lembretes (24 h e 12 h antes, pedindo para confirmar ou remarcar) e avisos de falta, enviados pela Bia automaticamente"
      />
      <ErrorBoundary name="Mensagens enviadas">
        <MensagensView />
      </ErrorBoundary>
    </>
  );
}
