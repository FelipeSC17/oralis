'use client';

import { H2, LegalPage, usePublicClinic } from '@/components/legal/LegalPage';
import { SUPPORT_WHATSAPP_LABEL } from '@/lib/support';

/** Política de Privacidade (LGPD — Lei nº 13.709/2018). Pública: o link vai para os pacientes no WhatsApp. */
export default function PrivacidadePage() {
  const clinic = usePublicClinic();
  const contact = [clinic.phone && `telefone ${clinic.phone}`, clinic.whatsapp && `WhatsApp ${clinic.whatsapp}`].filter(Boolean).join(' ou ');

  return (
    <LegalPage title="Política de Privacidade">
      <p>
        Esta política explica como a <strong>{clinic.name}</strong> (&quot;Clínica&quot;) trata os seus dados pessoais quando você fala com a
        Clínica pelo WhatsApp, marca uma consulta ou é atendido pela equipe, de acordo com a Lei Geral de Proteção de Dados (Lei nº
        13.709/2018 — LGPD). O atendimento usa o sistema <strong>Oralis</strong>, fornecido à Clínica como ferramenta de gestão.
      </p>

      <H2>1. Quem é responsável pelos seus dados</H2>
      <p>
        <strong>Controladora:</strong> a {clinic.name}
        {clinic.address && `, ${clinic.address}`}. É ela quem decide como os dados são usados e quem responde aos seus pedidos.
      </p>
      <p>
        <strong>Operador:</strong> o Oralis, que fornece o sistema e trata os dados somente seguindo as instruções da Clínica, conforme
        contrato de tratamento de dados firmado entre os dois (art. 39 da LGPD).
      </p>
      <p>
        <strong>Encarregado (contato para assuntos de privacidade):</strong> a própria Clínica{contact && `, pelo ${contact}`}.
      </p>

      <H2>2. Quais dados tratamos</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Identificação e contato:</strong> nome e número de WhatsApp.
        </li>
        <li>
          <strong>Conversas:</strong> as mensagens trocadas com a Clínica pelo WhatsApp.
        </li>
        <li>
          <strong>Agenda:</strong> consultas marcadas, procedimento, dentista, data, horário, confirmação de presença e comparecimento.
        </li>
        <li>
          <strong>Informações de saúde que você contar</strong> (por exemplo, dor ou o motivo da consulta). São dados pessoais sensíveis e
          recebem cuidado redobrado.
        </li>
        <li>
          <strong>Equipe da Clínica:</strong> nome, e-mail, perfil de acesso e registro de atividades no sistema (data, ação e endereço IP).
        </li>
      </ul>
      <p>Não pedimos documentos, exames ou dados bancários pelo WhatsApp. Leve esses itens à consulta.</p>

      <H2>3. Para que usamos e com qual base legal</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          Responder suas dúvidas, informar valores e marcar, remarcar, confirmar ou cancelar consultas — execução de contrato e
          procedimentos preliminares a pedido do titular (art. 7º, V).
        </li>
        <li>
          Enviar a confirmação e o lembrete da consulta e perguntar se você vai comparecer — execução de contrato e legítimo interesse da
          Clínica em organizar a agenda (art. 7º, V e IX).
        </li>
        <li>Tratar informações de saúde para a sua triagem e atendimento — tutela da saúde (art. 11, II, &quot;f&quot;).</li>
        <li>Cumprir obrigações legais e regulatórias da Clínica e se defender em processos (art. 7º, II e VI).</li>
        <li>Manter a segurança do sistema e registrar quem fez o quê — legítimo interesse (art. 7º, IX).</li>
      </ul>
      <p>Seus dados não são vendidos nem usados para propaganda.</p>

      <H2>4. Atendimento com assistente virtual</H2>
      <p>
        O primeiro atendimento no WhatsApp pode ser feito pela <strong>Bia</strong>, assistente virtual da Clínica com inteligência
        artificial. Ela responde dúvidas e marca consultas usando as informações cadastradas pela Clínica, não faz diagnóstico e não
        substitui o dentista. A equipe acompanha as conversas e pode assumir o atendimento a qualquer momento — se preferir falar com uma
        pessoa, é só pedir.
      </p>
      <p>
        Para gerar as respostas, o texto das mensagens é processado pelo provedor de inteligência artificial contratado pela Clínica
        (atualmente o Google Gemini), de acordo com os termos desse provedor.
      </p>
      <p>
        A assistente pode marcar, confirmar, remarcar ou desmarcar consultas de forma automática, sempre a partir do que você pediu na
        conversa. Você tem direito de pedir que uma pessoa da equipe revise qualquer decisão tomada de forma automatizada (art. 20 da LGPD):
        basta pedir na própria conversa ou pelos contatos da Clínica.
      </p>

      <H2>5. Com quem os dados são compartilhados</H2>
      <p>Somente com fornecedores necessários para o atendimento funcionar, que tratam os dados em nome da Clínica:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Hospedagem do sistema (Oracle Cloud, em São Paulo/SP) e banco de dados (Supabase, em São Paulo/SP).</li>
        <li>Provedor de inteligência artificial (Google), para gerar as respostas da assistente virtual.</li>
        <li>WhatsApp (Meta), canal por onde as mensagens chegam e saem.</li>
        <li>Autoridades públicas, quando houver obrigação legal ou ordem judicial.</li>
      </ul>
      <p>
        Alguns desses fornecedores podem processar dados fora do Brasil. Nesses casos, a transferência segue o art. 33 da LGPD, com
        fornecedores que adotam padrões de proteção compatíveis.
      </p>

      <H2>6. Por quanto tempo guardamos</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Conversas e agenda: enquanto houver relacionamento com a Clínica ou até você pedir a eliminação.</li>
        <li>Cópias de segurança (backup): 14 dias, apagadas automaticamente depois disso.</li>
        <li>Registros de acesso da equipe: pelo prazo necessário à segurança e ao cumprimento da lei (Marco Civil da Internet).</li>
        <li>Dados que a Clínica precise manter por obrigação legal ou regulatória são guardados pelo prazo exigido.</li>
      </ul>

      <H2 id="direitos">7. Seus direitos (LGPD, art. 18)</H2>
      <p>Você pode, a qualquer momento e sem custo:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>confirmar se tratamos seus dados e receber uma cópia deles;</li>
        <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
        <li>pedir a eliminação, anonimização ou bloqueio de dados desnecessários;</li>
        <li>saber com quem seus dados foram compartilhados;</li>
        <li>revogar o consentimento, quando ele for a base do tratamento;</li>
        <li>pedir a portabilidade dos dados a outro fornecedor;</li>
        <li>deixar de receber lembretes e mensagens da Clínica;</li>
        <li>pedir a revisão, por uma pessoa, de decisões tomadas de forma automatizada;</li>
        <li>ser informado sobre a possibilidade de não dar consentimento e o que acontece se não der;</li>
        <li>apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).</li>
      </ul>
      <p>
        Para exercer seus direitos, fale com a Clínica{contact && ` pelo ${contact}`} ou mande a mensagem pelo próprio WhatsApp da
        Clínica. Para sua segurança, podemos pedir uma confirmação de que você é o titular dos dados. Responderemos em até 15 dias.
      </p>
      <p>
        Alguns dados podem continuar guardados mesmo após um pedido de eliminação, quando a lei obrigar a Clínica a mantê-los (por
        exemplo, registros de atendimento) ou para defesa em processos (art. 16 da LGPD). Nesses casos, explicaremos o motivo.
      </p>

      <H2>8. Segurança</H2>
      <p>
        Usamos conexão criptografada (HTTPS), senhas guardadas de forma irreversível, chaves de acesso criptografadas, acesso separado por
        perfil (recepção e administração), registro de todas as ações da equipe, cópias de segurança diárias e servidores no Brasil.
        Nenhum sistema é 100% imune a falhas; se ocorrer um incidente que possa causar risco ou dano relevante, a Clínica comunicará você e
        a ANPD, como manda a lei.
      </p>

      <H2 id="cookies">9. Cookies</H2>
      <p>
        O painel da Clínica usa somente um cookie essencial, que mantém a equipe conectada com segurança. Não usamos cookies de
        propaganda, de rastreamento ou de análise de terceiros. Esta página de privacidade não instala cookies.
      </p>

      <H2>10. Crianças e adolescentes</H2>
      <p>
        O atendimento de menores de 18 anos deve ser feito com um responsável legal, e os dados são tratados no melhor interesse da criança
        ou do adolescente (art. 14 da LGPD).
      </p>

      <H2>11. Mudanças nesta política</H2>
      <p>
        Esta política pode ser atualizada. A data da última atualização fica no topo da página. Mudanças importantes serão avisadas pelos
        canais da Clínica.
      </p>

      <p className="pt-4 text-sm text-ink-3">
        Dúvidas sobre o sistema Oralis: suporte pelo WhatsApp {SUPPORT_WHATSAPP_LABEL}. Pedidos sobre os seus dados devem ser feitos à
        Clínica.
      </p>
    </LegalPage>
  );
}
