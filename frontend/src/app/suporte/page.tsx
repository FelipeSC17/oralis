import { SuporteView } from '@/components/suporte/SuporteView';
import { PageHeader } from '@/components/ui/PageHeader';

export default function SuportePage() {
  return (
    <>
      <PageHeader title="Suporte" description="Algo deu errado ou ficou alguma dúvida? Abra um chamado e fale direto com o suporte do Oralis." />
      <SuporteView />
    </>
  );
}
