# Acordo de Tratamento de Dados Pessoais (LGPD)

Anexo ao contrato de uso do sistema **Oralis**. Preencha os campos entre colchetes, imprima em duas vias e assinem.

---

**CONTROLADORA:** [NOME DA CLÍNICA], inscrita no CNPJ nº [CNPJ], com sede em [ENDEREÇO], representada por [NOME DO RESPONSÁVEL], CPF [CPF] ("Clínica").

**OPERADOR:** [SEU NOME COMPLETO OU EMPRESA], CPF/CNPJ nº [CPF OU CNPJ], com endereço em [ENDEREÇO], fornecedor do sistema Oralis ("Oralis").

As partes firmam este acordo para cumprir a Lei nº 13.709/2018 (LGPD), especialmente os arts. 37 a 40.

## 1. Objeto

1.1. O Oralis fornece à Clínica um sistema de agenda, atendimento por WhatsApp com assistente virtual (Bia), lembretes automáticos e painel de gestão. Para isso, trata dados pessoais **em nome da Clínica e somente conforme as instruções dela**.

1.2. Dados tratados: nome e WhatsApp de pacientes; mensagens trocadas; consultas (procedimento, dentista, data, situação); informações de saúde que o paciente relatar; dados da equipe da Clínica (nome, e-mail, perfil, registros de acesso).

1.3. Finalidade: exclusivamente o atendimento e a organização da agenda da Clínica. O Oralis **não** usa os dados para finalidade própria, propaganda ou venda.

## 2. Obrigações do Oralis (operador)

2.1. Tratar os dados apenas conforme as instruções da Clínica e este acordo.

2.2. Manter medidas de segurança adequadas (art. 46): conexão criptografada (HTTPS), senhas guardadas de forma irreversível, chaves criptografadas, acesso por perfil, registro de atividades, cópia de segurança diária e servidores no Brasil.

2.3. Garantir sigilo: só pessoas autorizadas e comprometidas com confidencialidade acessam os dados.

2.4. Usar apenas os suboperadores listados no item 4 e avisar a Clínica antes de trocar algum deles.

2.5. Avisar a Clínica em até **48 horas** depois de saber de qualquer incidente de segurança que envolva os dados, com a descrição do ocorrido, dos dados afetados e das medidas tomadas (art. 48).

2.6. Ajudar a Clínica a atender os pedidos dos pacientes (art. 18), inclusive pela ferramenta Administração → Pacientes (LGPD).

2.7. Ao fim do contrato, entregar à Clínica uma cópia dos dados (se ela pedir) e apagá-los em até **30 dias**, exceto o que a lei obrigar a guardar.

## 3. Obrigações da Clínica (controladora)

3.1. Ter base legal para os dados que insere ou recebe pelo sistema e informar os pacientes (Política de Privacidade em `/privacidade`).

3.2. Indicar o encarregado (contato para assuntos de privacidade) e responder aos pedidos dos pacientes em até 15 dias.

3.3. Decidir sobre o provedor de inteligência artificial usado pela assistente. **Enquanto a Clínica optar pelo plano gratuito do provedor (Google Gemini), ela declara estar ciente de que os termos desse provedor permitem o uso do conteúdo das mensagens para melhoria dos serviços do Google, inclusive com revisão humana, e assume essa escolha.** No plano pago, o provedor não usa as mensagens para esse fim.

3.4. Cuidar dos acessos da própria equipe: logins individuais, senhas fortes e remoção imediata de quem sair.

3.5. Usar número de WhatsApp próprio da Clínica para o atendimento e estar ciente de que a integração com o WhatsApp não é oficial e pode ser limitada pelo próprio WhatsApp.

## 4. Suboperadores autorizados

| Fornecedor | Para quê | Onde |
|---|---|---|
| Oracle Cloud | Servidor do sistema | São Paulo/SP |
| Supabase | Banco de dados | São Paulo/SP (AWS sa-east-1) |
| Google (Gemini) | Respostas da assistente virtual | Pode processar fora do Brasil |
| WhatsApp (Meta) | Canal das mensagens | Pode processar fora do Brasil |
| DuckDNS | Endereço do site (não recebe dados de pacientes) | — |

As transferências internacionais seguem o art. 33 da LGPD.

## 5. Responsabilidade

5.1. Cada parte responde pelos danos que causar por descumprir a LGPD ou este acordo, nos termos dos arts. 42 a 45 da lei.

5.2. O Oralis responde solidariamente apenas quando descumprir a lei ou deixar de seguir as instruções lícitas da Clínica (art. 42, §1º, I).

## 6. Vigência

Este acordo vale enquanto durar o uso do sistema e, depois disso, até a eliminação dos dados prevista no item 2.7.

Foro: [CIDADE DA CLÍNICA].

[CIDADE], [DATA].

______________________________________
[NOME DA CLÍNICA] — Controladora

______________________________________
[SEU NOME] — Oralis (Operador)
