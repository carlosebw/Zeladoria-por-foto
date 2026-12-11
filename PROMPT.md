Quero criar uma spec para um protótipo de hackathon chamado "Zeladoria por Foto". NÃO escreva código ainda. Gere apenas requirements, design e tasks para eu revisar.

A banca avalia quatro critérios. Cada parte abaixo existe para atender um deles, então mantenha essa rastreabilidade na spec.

==================================================
1. CLAREZA DO PROBLEMA (público e tarefa difícil bem definidos)
==================================================
Público: servidor da secretaria de zeladoria/obras de uma prefeitura.
Tarefa difícil: hoje as reclamações chegam soltas, sem triagem, e o servidor não sabe rapidamente o que é urgente nem se a prefeitura já tem contrato ou licitação para resolver aquele tipo de problema.
Quem envia: o cidadão, pelo celular.

==================================================
2. VALOR PARA QUEM USA (ajuda de verdade a decidir ou concluir a tarefa)
==================================================
A aplicação tem duas áreas no mesmo projeto:

APP DO CIDADÃO (mobile first)
- Layout em uma coluna, botões grandes, botão que abre a câmera direto (input file com accept="image/*" e capture="environment")
- Envia foto, descrição curta e município (lista da API do IBGE: https://servicodados.ibge.gov.br/api/v1/localidades/estados/{UF}/municipios)
- A IA borra rostos e placas, mostra o resultado e o cidadão confirma ou reenvia a foto
- Recebe número de protocolo e consulta o status: recebida, em análise, encaminhada, resolvida
- Não pedir nome, CPF, telefone ou qualquer dado pessoal

TRIAGEM DA IA (centro do produto: a IA sugere, o servidor decide)
Para cada ocorrência, a IA recebe foto e descrição e retorna JSON:
- categoria: iluminacao, buraco, lixo, poda, calcada, outros
- prioridade: alta, media, baixa
- justificativa: uma frase explicando a decisão
- foto_valida: false se não for problema urbano, rejeitando com aviso ao cidadão
Validar o JSON; se vier inválido, marcar "triagem pendente" para análise manual.

PAINEL DA PREFEITURA (prioriza desktop, sem quebrar no celular)
- Lista de ocorrências ordenada por prioridade
- Detalhe com foto, descrição, triagem da IA com justificativa e a situação de contratação da categoria: "contrato vigente", "licitação em andamento" ou "sem contratação publicada"
- Servidor aceita ou corrige a triagem e altera o status, e o cidadão vê a mudança
- Resumo por categoria destacando onde há muitas ocorrências e nenhuma contratação, para apoiar a decisão do que licitar

==================================================
3. QUALIDADE DA DEMO (funciona com dados reais em caso concreto)
==================================================
Fontes oficiais:
- PNCP contratos: https://pncp.gov.br/api/consulta/v1/contratos (cnpjOrgao, dataInicial e dataFinal em AAAAMMDD, pagina, tamanhoPagina até 500). Relacionar à categoria por palavras-chave em objetoContrato
- PNCP licitações: https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao (dataInicial, dataFinal, codigoModalidadeContratacao 6 = pregão eletrônico e 8 = dispensa, uf, codigoMunicipioIbge, pagina, tamanhoPagina até 50). Relacionar por palavras-chave em objetoCompra
- IBGE localidades para municípios

Caso concreto da demo, com dados reais carregados no seed:
- Florianópolis/SC, CNPJ 82892282000143, IBGE 4205407: não há contratação de zeladoria publicada no PNCP, então o painel deve mostrar a lacuna
- Araranguá/SC, CNPJ 82911249000113: há licitação real de luminárias públicas LED, então uma foto de poste apagado deve encontrá-la. Buscar o código IBGE pela API, não fixar

Regras de dados:
- Proibido inventar contratos, valores ou empresas. Todo dado de contratação vem do PNCP e é exibido com link da publicação original e data da consulta
- O PNCP bloqueia excesso de chamadas (erro 429). Buscar uma vez, guardar no SQLite e reutilizar, com espera e nova tentativa em caso de 429
- Fotos do seed são reais, sem pessoas e sem placas, numa pasta /seed/fotos que o time vai preencher
- A demo precisa rodar o fluxo ponta a ponta: celular envia, IA tria, painel mostra, servidor encaminha, cidadão vê o status

Rodapé fixo no painel com: fonte dos dados, data do recorte e a limitação "nem todo município publica suas contratações no PNCP e a relação categoria x contrato é feita por palavras-chave, portanto aproximada".

==================================================
4. HIPÓTESE COMERCIAL (quem paga, pelo que paga, como testar)
==================================================
Não é código, mas registre no design para a apresentação:
- Quem paga: a prefeitura, por assinatura mensal por município
- Pelo que paga: triagem automática das reclamações e visão de onde falta contratação
- Como testar: apresentar o painel com os dados do próprio município a uma secretaria de obras e medir se ela usaria para priorizar atendimentos e decidir a próxima licitação

==================================================
STACK
==================================================
- Front: React + Vite
- Back: Node + Express, API REST
- Banco: SQLite
- IA: API de visão chamada só pelo back, provedor e chave via .env. Sem chave configurada, usar modo simulado com triagem fixa e aviso visível "modo simulado", para a demo nunca travar

==================================================
FORA DO ESCOPO AGORA (registrar como fase futura)
==================================================
- Modo offline via PWA, com service worker e fila no IndexedDB, enviando quando a conexão voltar. Sem app nativo

==================================================
ORDEM DAS TASKS
==================================================
Back e dados primeiro (PNCP, IBGE e SQLite com seed), depois triagem da IA, depois o fluxo das duas telas, e visual por último. Prioridade é funcionar ponta a ponta, não ficar bonito.