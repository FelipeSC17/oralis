'use client';

import Link from 'next/link';
import { H2, LegalPage, usePublicClinic } from '@/components/legal/LegalPage';
import { SUPPORT_WHATSAPP_LABEL } from '@/lib/support';

/** Termos de Uso do atendimento e do sistema Oralis. */
export default function TermosPage() {
  const clinic = usePublicClinic();

  return (
    <LegalPage title="Termos de Uso">
      <p>
        Estes termos valem para quem fala com a <strong>{clinic.name}</strong> (&quot;Clínica&quot;) pelo WhatsApp e para a equipe da
        Clínica que usa o sistema <strong>Oralis</strong>. Ao usar esses serviços, você concorda com estes termos e com a{' '}
        <Link href="/privacidade" className="font-semibold text-lav-700 hover:underline">
          Política de Privacidade
        </Link>
        .
      </p>

      <H2>1. O serviço</H2>
      <p>
        Pelo WhatsApp da Clínica você pode tirar dúvidas sobre tratamentos, valores, horários, convênios e formas de pagamento, e marcar,
        remarcar, confirmar ou cancelar consultas. O primeiro atendimento pode ser feito pela Bia, assistente virtual com inteligência
        artificial, acompanhada pela equipe da Clínica.
      </p>

      <H2>2. Limites da assistente virtual</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>A assistente não é dentista: não faz diagnóstico, não receita medicamentos e não substitui a consulta.</li>
        <li>
          As informações seguem o que a Clínica cadastrou. Valores marcados como &quot;a partir de&quot; são estimativas; o valor final é
          definido na avaliação.
        </li>
        <li>Respostas automáticas podem conter erros. Em caso de dúvida, peça para falar com a equipe.</li>
        <li>
          <strong>Emergências:</strong> o WhatsApp não é canal de urgência. Em caso de dor forte, sangramento ou trauma, ligue para a
          Clínica{clinic.phone && ` (${clinic.phone})`} ou procure um pronto-atendimento.
        </li>
      </ul>

      <H2>3. Consultas, confirmações e faltas</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>A consulta só está marcada depois da mensagem de confirmação da Clínica.</li>
        <li>Um dia antes, a Clínica pergunta se você vai comparecer. Responder ajuda a liberar o horário para outro paciente.</li>
        <li>Se não puder ir, avise o quanto antes para remarcar. Em caso de falta, a Clínica pode entrar em contato para remarcar.</li>
        <li>As regras de pagamento, cancelamento e retorno são as informadas pela Clínica.</li>
      </ul>

      <H2>4. Uso correto</H2>
      <p>
        Não envie conteúdo ofensivo, ilegal ou dados de terceiros sem autorização, nem tente acessar áreas restritas do sistema, burlar a
        segurança ou automatizar mensagens. A Clínica pode encerrar conversas que desrespeitem estes termos.
      </p>

      <H2>5. Para a equipe da Clínica</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Cada pessoa usa o próprio login; não compartilhe senha. Quem tiver acesso indevido deve ser removido em Administração → Equipe.</li>
        <li>O acesso é separado por perfil (recepção e administração) e todas as ações ficam registradas.</li>
        <li>Use os dados dos pacientes somente para o atendimento. Pedidos de pacientes sobre seus dados são feitos em Administração → Pacientes (LGPD).</li>
        <li>Mantenha os cadastros (preços, dentistas, horários e convênios) corretos: a assistente virtual responde com base neles.</li>
      </ul>

      <H2>6. Disponibilidade</H2>
      <p>
        O serviço depende de internet, do WhatsApp e de fornecedores externos (hospedagem e inteligência artificial) e pode ficar
        indisponível por manutenção ou por falhas desses serviços. A conexão com o WhatsApp é feita por integração não oficial e pode ser
        interrompida ou limitada pelo próprio WhatsApp. Nesses casos, fale com a Clínica por telefone.
      </p>

      <H2>7. Responsabilidade</H2>
      <p>
        A Clínica é responsável pelo atendimento e pelas informações que cadastra no sistema. O Oralis fornece a ferramenta e responde
        pelo funcionamento dela nos termos da lei e do contrato com a Clínica; não responde por decisões clínicas nem pelo conteúdo
        cadastrado pela Clínica.
      </p>

      <H2>8. Seus direitos como consumidor</H2>
      <p>
        Nada nestes termos limita os direitos garantidos pelo Código de Defesa do Consumidor (Lei nº 8.078/1990). Reclamações e dúvidas
        sobre o atendimento podem ser feitas diretamente à Clínica{clinic.phone && ` (${clinic.phone})`}.
      </p>

      <H2>9. Mudanças e foro</H2>
      <p>
        Estes termos podem ser atualizados, e a data da última versão fica no topo da página. Aplicam-se as leis brasileiras. Fica eleito o
        foro do domicílio do consumidor para resolver qualquer questão.
      </p>

      <p className="pt-4 text-sm text-ink-3">Suporte do sistema Oralis: WhatsApp {SUPPORT_WHATSAPP_LABEL}.</p>
    </LegalPage>
  );
}
