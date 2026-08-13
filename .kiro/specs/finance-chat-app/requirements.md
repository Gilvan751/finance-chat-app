# Requirements Document

## Introduction

O **Finance Chat App** é um aplicativo multiplataforma (Web e Mobile) para organização de finanças pessoais com interface conversacional em linguagem natural. O objetivo é eliminar a fricção do controle financeiro tradicional, permitindo que os usuários registrem despesas e receitas simplesmente digitando mensagens como fariam em um chat. O sistema interpreta as mensagens localmente usando NLP baseado em regex e dicionário de categorias em português, classifica transações automaticamente, acompanha metas financeiras e fornece dicas personalizadas via um agente financeiro offline com regras pré-definidas. A plataforma é 100% local (SQLite), sem dependência de APIs externas de IA.

---

## Glossary

- **Chat_Interface**: A interface conversacional principal onde o usuário digita mensagens em linguagem natural para interagir com o sistema.
- **NLP_Engine**: Módulo de processamento de linguagem natural baseado em regex e dicionário de categorias em português, compartilhado entre web e mobile.
- **Transaction**: Registro financeiro (despesa ou receita) extraído de uma mensagem do usuário, contendo valor, categoria, tipo e data.
- **Transaction_Classifier**: Componente responsável por atribuir uma categoria a uma transação com base no contexto da mensagem e no dicionário de categorias.
- **Financial_Goal**: Meta de economia definida pelo usuário, com valor-alvo, prazo e progresso acumulado.
- **Financial_Agent**: Assistente virtual que analisa os dados financeiros locais do usuário e gera dicas personalizadas com base em regras pré-definidas.
- **Report_Engine**: Módulo responsável por calcular e formatar relatórios e gráficos do desempenho financeiro do usuário.
- **Auth_Service**: Serviço de autenticação baseado em JWT que controla o acesso à conta do usuário.
- **API_Server**: Backend Node.js + Express que expõe endpoints REST para persistência e consulta de dados.
- **Local_Database**: Banco de dados SQLite armazenado localmente no dispositivo/servidor, contendo todas as transações, metas e preferências do usuário.
- **Session**: Período autenticado de uso do aplicativo, delimitado por login e logout ou expiração do token JWT.

---

## Requirements

### Requirement 1: Autenticação de Usuário

**User Story:** Como usuário, quero criar uma conta e fazer login com e-mail e senha, para que meus dados financeiros sejam protegidos e acessíveis apenas por mim.

#### Acceptance Criteria

1. THE Auth_Service SHALL armazenar senhas utilizando hash com salt (bcrypt, fator de custo mínimo 10).
2. WHEN o usuário fornece e-mail e senha válidos no login, THE Auth_Service SHALL retornar um token JWT com tempo de expiração de 24 horas.
3. WHEN o usuário fornece e-mail não cadastrado ou senha incorreta, THE Auth_Service SHALL retornar uma mensagem de erro genérica sem indicar qual campo está incorreto.
4. WHILE o token JWT está expirado ou ausente, THE API_Server SHALL rejeitar todas as requisições autenticadas com status HTTP 401, sendo que o status HTTP 401 deve ser utilizado para qualquer falha de autenticação, mesmo que ocorra antes da verificação do token.
5. WHEN o usuário realiza logout, THE Auth_Service SHALL invalidar o token JWT atual na lista de tokens revogados na Local_Database.
6. WHEN o campo e-mail ou senha se torna vazio durante a digitação no formulário de login, THE Chat_Interface SHALL exibir imediatamente uma mensagem de validação inline para cada campo vazio, sem aguardar o envio do formulário.
7. THE Auth_Service SHALL exigir senha com no mínimo 8 caracteres, contendo ao menos uma letra maiúscula, uma letra minúscula e um dígito numérico.

---

### Requirement 2: Registro de Transações via Chat

**User Story:** Como usuário, quero registrar despesas e receitas digitando mensagens em linguagem natural em português, para que o controle financeiro seja rápido e sem fricção.

#### Acceptance Criteria

1. WHEN o usuário envia uma mensagem contendo valor monetário e descrição de gasto ou receita, THE NLP_Engine SHALL extrair valor numérico, tipo (despesa ou receita) e descrição em até 500ms.
2. THE NLP_Engine SHALL reconhecer expressões monetárias nos formatos: "R$ 50,00", "50 reais", "cinquenta reais", "R$50" e variações com vírgula ou ponto como separador decimal.
3. WHEN o NLP_Engine extrai uma transação da mensagem, THE Transaction_Classifier SHALL atribuir uma categoria à transação em até 200ms.
4. WHEN uma transação é classificada, THE Chat_Interface SHALL exibir uma confirmação ao usuário com valor, categoria inferida e tipo, antes de persistir o registro.
5. WHEN o usuário confirma a transação exibida na Chat_Interface, THE API_Server SHALL persistir a Transaction na Local_Database com timestamp UTC.
6. IF a mensagem do usuário não contiver valor monetário reconhecível, THEN THE NLP_Engine SHALL retornar indicação de falha de extração e THE Chat_Interface SHALL solicitar ao usuário que reformule a mensagem.
7. WHEN o usuário envia uma mensagem de correção referenciando a última transação (ex: "não, foram 60 reais"), THE NLP_Engine SHALL identificar a intenção de edição e THE API_Server SHALL atualizar a Transaction mais recente na Local_Database.
8. THE NLP_Engine SHALL processar mensagens com comprimento de até 500 caracteres.

---

### Requirement 3: Classificação Automática de Transações

**User Story:** Como usuário, quero que minhas transações sejam classificadas automaticamente em categorias, para que eu não precise categorizar cada gasto manualmente.

#### Acceptance Criteria

1. THE Transaction_Classifier SHALL manter um dicionário de categorias em português contendo no mínimo as categorias: Alimentação, Transporte, Moradia, Saúde, Lazer, Educação, Vestuário, Salário, Outros.
2. WHEN o Transaction_Classifier não encontra correspondência no dicionário de categorias para a descrição da transação, THE Transaction_Classifier SHALL atribuir a categoria "Outros".
3. WHEN o usuário rejeita a categoria inferida na confirmação da Chat_Interface, THE Chat_Interface SHALL apresentar a lista de categorias disponíveis para seleção manual.
4. WHEN o usuário seleciona manualmente uma categoria diferente da inferida, THE Transaction_Classifier SHALL registrar o par (descrição normalizada, categoria corrigida) na Local_Database para uso em classificações futuras.
5. FOR ALL transações com mesma descrição normalizada, THE Transaction_Classifier SHALL atribuir a categoria mais frequentemente confirmada pelo usuário para aquela descrição.
6. THE Transaction_Classifier SHALL normalizar descrições removendo acentos, convertendo para minúsculas e eliminando stopwords em português antes de comparar com o dicionário.

---

### Requirement 4: Definição e Acompanhamento de Metas Financeiras

**User Story:** Como usuário, quero definir metas de economia e acompanhar meu progresso via chat, para que eu me mantenha motivado e disciplinado financeiramente.

#### Acceptance Criteria

1. WHEN o usuário envia uma mensagem definindo uma meta (ex: "quero economizar 500 reais até o fim do mês"), THE NLP_Engine SHALL extrair valor-alvo e prazo e THE API_Server SHALL criar um registro de Financial_Goal na Local_Database.
2. THE Financial_Goal SHALL conter: identificador único, valor-alvo, prazo (data), valor acumulado atual e status (ativa, concluída, expirada).
3. WHEN o usuário registra uma transação do tipo receita e existe ao menos uma Financial_Goal ativa, THE API_Server SHALL calcular o novo progresso da meta e exibir na Chat_Interface o percentual de conclusão atualizado.
4. WHEN o progresso de uma Financial_Goal atinge 100% do valor-alvo, THE Chat_Interface SHALL exibir mensagem de parabéns ao usuário e THE API_Server SHALL atualizar o status da meta para "concluída".
5. WHEN a data atual ultrapassa o prazo de uma Financial_Goal com status "ativa" e progresso inferior a 100%, THE API_Server SHALL atualizar o status para "expirada" e THE Chat_Interface SHALL notificar o usuário na próxima sessão.
6. WHEN o usuário solicita o progresso de suas metas via chat (ex: "como estão minhas metas?"), THE Chat_Interface SHALL exibir todas as Financial_Goals ativas com valor acumulado, valor-alvo e percentual de progresso.
7. THE API_Server SHALL permitir que o usuário tenha no máximo 10 Financial_Goals ativas simultaneamente.

---

### Requirement 5: Agente Financeiro com Dicas Personalizadas

**User Story:** Como usuário, quero receber dicas de economia personalizadas com base nos meus hábitos de gasto, para que eu possa melhorar minha saúde financeira sem precisar contratar um consultor.

#### Acceptance Criteria

1. THE Financial_Agent SHALL analisar as transações do usuário dos últimos 30 dias armazenadas na Local_Database para gerar dicas.
2. WHEN o usuário registra 5 ou mais transações na categoria Alimentação em 7 dias consecutivos com valor médio superior a R$ 30,00, THE Financial_Agent SHALL gerar uma dica de economia relacionada à categoria Alimentação.
3. WHEN os gastos totais do mês corrente superam 90% da soma das receitas do mesmo mês, THE Financial_Agent SHALL gerar um alerta de orçamento na Chat_Interface, incluindo os casos em que ambos os valores (gastos e receitas) são zero, pois a ausência de atividade financeira não isenta o alerta.
4. WHEN o Financial_Agent identifica uma categoria com crescimento de gastos superior a 20% em relação ao mês anterior, THE Financial_Agent SHALL gerar uma dica destacando o aumento nessa categoria.
5. THE Financial_Agent SHALL exibir no máximo 3 dicas ou alertas por sessão para evitar sobrecarga de informação ao usuário, interrompendo a geração exatamente ao atingir 3 itens independentemente de quais condições adicionais estejam ativas.
6. WHEN o usuário solicita dicas explicitamente via chat (ex: "me dê dicas de economia"), THE Financial_Agent SHALL retornar as dicas mais relevantes com base nas regras ativas, ou uma mensagem informando que não há dicas disponíveis no momento.
7. THE Financial_Agent SHALL operar exclusivamente com dados da Local_Database, sem realizar chamadas a serviços externos.
8. IF a Local_Database contiver menos de 5 transações registradas pelo usuário, THEN THE Financial_Agent SHALL retornar mensagem orientando o usuário a registrar mais transações antes de receber dicas personalizadas.

---

### Requirement 6: Visualização de Relatórios

**User Story:** Como usuário, quero visualizar relatórios e gráficos do meu desempenho financeiro, para que eu entenda meus padrões de gasto e receita de forma clara e rápida.

#### Acceptance Criteria

1. THE Report_Engine SHALL calcular e disponibilizar os seguintes relatórios: resumo mensal (total de receitas, total de despesas, saldo), gastos por categoria no período e evolução de saldo nos últimos 6 meses.
2. WHEN o usuário solicita um relatório via chat (ex: "mostre meu resumo do mês"), THE Report_Engine SHALL retornar os dados calculados a partir da Local_Database e THE Chat_Interface SHALL renderizar o relatório correspondente em até 1 segundo.
3. THE Chat_Interface SHALL renderizar gráficos de pizza para distribuição de gastos por categoria e gráfico de linha para evolução de saldo.
4. WHEN o usuário especifica um período customizado no relatório (ex: "gastos de janeiro a março"), THE Report_Engine SHALL filtrar as transações da Local_Database pelo intervalo de datas especificado.
5. THE Report_Engine SHALL exportar o relatório do período selecionado no formato CSV contendo: data, descrição, categoria, tipo e valor de cada transação.
6. IF a Local_Database não contiver transações no período solicitado, THEN THE Report_Engine SHALL retornar relatório com valores zerados e THE Chat_Interface SHALL exibir mensagem informando ausência de dados para o período.
7. THE Report_Engine SHALL calcular todos os relatórios utilizando apenas dados da Local_Database, sem transmitir dados a serviços externos.

---

### Requirement 7: Sincronização e Compartilhamento de Lógica entre Plataformas

**User Story:** Como usuário, quero ter a mesma experiência de chat financeiro tanto no navegador quanto no aplicativo mobile, para que eu possa usar o app no dispositivo que preferir.

#### Acceptance Criteria

1. THE NLP_Engine SHALL ser implementado como módulo JavaScript compartilhado, utilizável tanto na aplicação React (web) quanto na aplicação React Native/Expo (mobile) sem duplicação de lógica.
2. THE Financial_Agent SHALL ser implementado como módulo JavaScript compartilhado entre as plataformas web e mobile.
3. WHEN o usuário acessa a aplicação web, THE Chat_Interface SHALL renderizar de forma responsiva em viewports com largura mínima de 320px e máxima de 1920px, mantendo funcionalidade completa em todas as larguras nesse intervalo, e exibindo mensagem de erro informativa sobreponível quando o viewport ultrapassar 1920px de largura, sem interromper a renderização responsiva.
4. THE Chat_Interface na plataforma mobile SHALL suportar entrada de texto via teclado nativo do dispositivo e exibir confirmações de transação em componentes acessíveis ao toque com área mínima de 44x44 pontos.
5. THE API_Server SHALL expor os mesmos endpoints REST para as plataformas web e mobile, sem versões separadas de API.

---

### Requirement 8: Integridade e Persistência de Dados

**User Story:** Como usuário, quero que meus dados financeiros sejam armazenados de forma confiável e íntegra, para que eu não perca registros de transações ou metas.

#### Acceptance Criteria

1. THE Local_Database SHALL aplicar restrições de integridade referencial entre transações e categorias, impedindo registros órfãos.
2. WHEN o API_Server recebe uma requisição de persistência de Transaction, THE API_Server SHALL executar a operação em uma transação de banco de dados atômica, garantindo que a Transaction seja gravada integralmente ou não gravada.
3. THE Local_Database SHALL armazenar timestamps de criação e última modificação para todos os registros de Transaction e Financial_Goal.
4. IF uma operação de escrita na Local_Database falhar, THEN THE API_Server SHALL retornar status HTTP 500 com mensagem de erro e THE Chat_Interface SHALL exibir mensagem de falha ao usuário sem exibir detalhes técnicos internos.
5. THE API_Server SHALL validar o formato e os limites dos campos de Transaction antes de gravar na Local_Database, rejeitando valores negativos de montante e datas inválidas de forma independente; transações com valor zero são consideradas válidas e devem ser aceitas mesmo que outros campos da mesma requisição sejam inválidos, retornando erro apenas pelos campos efetivamente inválidos.
