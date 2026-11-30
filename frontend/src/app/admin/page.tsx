import { AdminApp } from '@/components/admin/AdminApp';
import { PageHeader } from '@/components/ui/PageHeader';

export default function AdminPage() {
  return (
    <>
      <PageHeader title="Administração" description="Cadastros da clínica e configuração da Bia" />
      <AdminApp />
    </>
  );
}
