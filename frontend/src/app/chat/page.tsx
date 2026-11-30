'use client';

import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthGate';
import { SimuladorView } from '@/components/chat/SimuladorView';
import { PageHeader } from '@/components/ui/PageHeader';

export default function ChatPage() {
  const { user } = useAuth();

  if (user.role !== 'administrador') {
    return (
      <div role="alert" className="glass-card mx-auto mt-6 max-w-md p-8 text-center">
        <ShieldAlert className="mx-auto size-8 text-lav-600" aria-hidden />
        <p className="mt-3 font-bold text-ink">Área do administrador</p>
        <p className="mt-1 text-sm text-ink-2">O teste da Bia fica com o administrador da clínica. As conversas reais estão em Conversas WhatsApp.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Testar a Bia" description="Finja ser um paciente e veja como a Bia responde com os preços, dentistas e horários cadastrados." />
      <SimuladorView />
    </>
  );
}
