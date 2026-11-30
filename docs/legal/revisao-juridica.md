# Revisão dos documentos legais do Oralis (04/11/2026)

Revisão feita pelo Claude conferindo a LGPD (Lei 13.709/2018), o Marco Civil da Internet (Lei 12.965/2014) e o Código de Defesa do Consumidor (Lei 8.078/1990). **Não substitui um advogado**: use esta lista para a revisão profissional antes de vender em escala.

## Documentos

| Documento | Onde |
|---|---|
| Política de Privacidade | site `/privacidade` (`frontend/src/app/privacidade/page.tsx`) |
| Termos de Uso | site `/termos` (`frontend/src/app/termos/page.tsx`) |
| Acordo de Tratamento de Dados (clínica × Oralis) | `docs/legal/contrato-tratamento-de-dados.md` |
| Aviso ao paciente | 1ª resposta da Bia no WhatsApp, com link da política |

## Conferido e atendido

- Controladora (clínica), operador (Oralis) e encarregado identificados (art. 5º, 37 a 41).
- Dados, finalidades e bases legais por finalidade (art. 7º e 11), incluindo dados de saúde (tutela da saúde).
- Compartilhamento e suboperadores, com transferência internacional (art. 33).
- Prazos de guarda e exceções à eliminação (art. 15 e 16).
- Todos os direitos do art. 18, prazo de resposta e revisão de decisões automatizadas (art. 20).
- Segurança e comunicação de incidentes (art. 46 a 48).
- Cookies: só o essencial de sessão (sem banner necessário).
- Crianças e adolescentes (art. 14).
- Transparência sobre o uso de assistente virtual com IA e direito de falar com uma pessoa.
- Termos sem cláusula que exclua a responsabilidade perante o consumidor (CDC art. 25 e 51) e com foro do consumidor.
- Ferramenta para atender pedidos: Administração → Pacientes (LGPD), com registro de cada pedido.

## Para o advogado confirmar

1. Se os dados de saúde contados no WhatsApp podem se apoiar só em "tutela da saúde" ou se também convém pedir consentimento.
2. O uso do plano gratuito do Gemini com pacientes reais (o acordo põe a decisão e o risco na clínica, item 3.3).
3. Prazos de guarda exigidos pelo CFO para registros de atendimento odontológico e como isso conversa com a agenda do sistema.
4. Se o Oralis deve ser formalizado como empresa (CNPJ) antes de vender e quem será o responsável no contrato.
5. Cláusulas de preço, suporte e cancelamento no contrato comercial (não incluídas aqui).
6. Necessidade de registro de operações de tratamento (art. 37) em formato próprio.

## Pendências que dependem de você

- Preencher o acordo com os dados da clínica e os seus, e assinar.
- Cadastrar endereço e telefones reais da clínica em Administração (aparecem na política automaticamente).
