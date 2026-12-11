# Design: Zeladoria por Foto

> **Versão anterior (etapa 1). Não use como plano.** Esta spec descreve o app do cidadão com Florianópolis e Araranguá, IBGE, licitações e SQLite. O escopo atual é o fiscal de contrato, com Joinville como caso da demo e só a API de contratos do PNCP. Veja [README.md](../../../README.md) e [ETAPAS.md](../../../ETAPAS.md).

Os critérios da banca aparecem como tags **[C1]** a **[C4]**, como em `requirements.md`.

## 1. Visão geral [C1]

Um único repositório com três partes:

```
/client    React + Vite (app do cidadão em /  e painel em /painel)
/server    Node + Express, API REST, SQLite
/seed      fotos/ (preenchida pelo time) e scripts de carga
```

```mermaid
flowchart LR
  C[Cidadão no celular] -->|foto + descrição + município| API[Express API]
  API --> IA[Provedor de visão ou modo simulado]
  API --> DB[(SQLite)]
  PNCP[PNCP] -->|1 busca por município| JOB[Carga de contratação]
  IBGE[IBGE] --> JOB
  IBGE --> C
  JOB --> DB
  S[Servidor da prefeitura] -->|painel| API
  API --> S
```

## 2. Fluxo ponta a ponta [C3]

1. **Pré-visualização.** O cidadão envia foto, descrição e município para `POST /api/ocorrencias/previa`.
   - O back remove EXIF, chama a IA de triagem e a detecção de rostos e placas, e borra as regiões.
   - Se `foto_valida = false`, responde com aviso e não grava nada.
   - Caso contrário, grava a prévia (foto borrada e triagem) em estado temporário e devolve o id da prévia e a imagem borrada.
2. **Confirmação.** O cidadão confirma em `POST /api/ocorrencias/:previaId/confirmar`. O back cria a ocorrência, gera o protocolo e devolve o número. Para reenviar, o cidadão envia uma nova prévia e a anterior expira.
3. **Painel.** O servidor lista, abre o detalhe, vê a triagem e a situação de contratação, corrige a triagem e muda o status.
4. **Consulta.** O cidadão consulta `GET /api/protocolos/:protocolo` e vê o status atual.

A foto original nunca é gravada de forma definitiva. Só a versão borrada fica no disco depois da confirmação.

## 3. Modelo de dados (SQLite)

| Tabela | Campos principais |
|---|---|
| `municipio` | `ibge_codigo` (PK), `nome`, `uf`, `cnpj_orgao` |
| `ocorrencia` | `id`, `protocolo` (único), `municipio_ibge`, `descricao`, `foto_path`, `status`, `triagem_pendente`, `criada_em`, `atualizada_em` |
| `triagem` | `ocorrencia_id`, `categoria_ia`, `prioridade_ia`, `justificativa_ia`, `categoria_final`, `prioridade_final`, `modo` (`ia` ou `simulado`), `revisada_por_servidor` |
| `previa` | `id`, `foto_path`, `descricao`, `municipio_ibge`, `triagem_json`, `expira_em` |
| `contratacao` | `id`, `municipio_ibge`, `tipo` (`contrato` ou `licitacao`), `categoria`, `objeto`, `trecho_casado`, `situacao_origem`, `vigencia_fim` / `encerramento_proposta`, `link_pncp`, `consultado_em` |
| `coleta` | `municipio_ibge`, `fonte`, `janela_inicio`, `janela_fim`, `consultado_em`, `total_registros`, `erro` |

Notas:
- Não existe coluna de dado pessoal em nenhuma tabela (R2.5).
- O protocolo é aleatório (por exemplo `ZEL-` + 8 caracteres), para não ser adivinhado por sequência.
- `coleta` registra cada busca no PNCP. Isso alimenta o rodapé (data do recorte) e evita repetir chamadas (R5.5).

## 4. API REST

| Método e rota | Uso |
|---|---|
| `GET /api/ibge/ufs/:uf/municipios` | Lista de municípios, com cache local do IBGE |
| `POST /api/ocorrencias/previa` | Foto, descrição, município. Devolve prévia ou rejeição |
| `POST /api/ocorrencias/:previaId/confirmar` | Cria a ocorrência e devolve o protocolo |
| `GET /api/protocolos/:protocolo` | Status público (sem dados internos) |
| `GET /api/painel/ocorrencias` | Lista ordenada por prioridade |
| `GET /api/painel/ocorrencias/:id` | Detalhe com triagem e contratação |
| `PATCH /api/painel/ocorrencias/:id` | Corrige triagem e/ou altera status |
| `GET /api/painel/resumo` | Resumo por categoria e lacunas |
| `GET /api/painel/meta` | Fonte, data do recorte, modo simulado (para rodapé e aviso) |
| `POST /api/admin/coleta/:ibge` | Dispara a coleta do PNCP de um município (uso do seed) |

As rotas `/api/painel/*` ficam atrás da senha única do `.env` (ver questão aberta 1 nos requisitos).

## 5. Integração com PNCP e IBGE [C3]

**Cliente PNCP** (`server/pncp`):
- Duas funções: `buscarContratos` e `buscarLicitacoes`. Ambas paginam até esgotar o resultado.
- Licitações: uma chamada por modalidade (6 e 8), filtradas por `uf` e `codigoMunicipioIbge`.
- Contratos: filtrados por `cnpjOrgao` e janela de datas.
- Em 429 ou erro de rede, espera com backoff exponencial (por exemplo 2 s, 4 s, 8 s) e tenta de novo até um máximo. Depois disso, grava o erro em `coleta` e segue com o que já existe no banco.
- Entre páginas, aplica um pequeno intervalo fixo para reduzir a chance de 429.

**Fonte única de verdade:** o painel nunca chama o PNCP em tempo real. Ele lê só o SQLite.

**IBGE:** o seed busca o código do município pela API (lista da UF, procura por nome). Nada de código fixado, nem o de Florianópolis ou de Araranguá.

**Relação categoria x contratação** (arquivo `server/pncp/palavras-chave.js`, fácil de revisar):

| Categoria | Palavras-chave iniciais (sem acento, minúsculas) |
|---|---|
| iluminacao | iluminacao publica, luminaria, led, poste, lampada |
| buraco | pavimentacao, recapeamento, tapa-buraco, asfalto, manutencao de vias |
| lixo | coleta de lixo, residuos solidos, limpeza urbana, varricao |
| poda | poda, arborizacao, supressao de arvores, roçada |
| calcada | calcada, passeio publico, acessibilidade |
| outros | (nenhuma) |

A lista é um ponto de partida. A equipe ajusta depois de ver o que o PNCP devolve de verdade.

**Situação por categoria e município:** calculada no momento da leitura, seguindo R5.7. O resultado inclui o registro que justificou a situação (link, data da consulta, trecho casado).

## 6. Triagem por IA [C2]

**Camada de provedor** (`server/ia`), com uma interface e duas implementações:
- `provedorReal`: lê `IA_PROVEDOR`, `IA_API_KEY` e `IA_MODELO` do `.env`. Envia foto e descrição e pede resposta JSON.
- `provedorSimulado`: usado quando não há chave. Devolve triagem fixa e determinística (por exemplo, derivada de palavras da descrição), sem detecção real de rostos e placas.

**Duas operações:**
1. `triar(foto, descricao)` devolve `{categoria, prioridade, justificativa, foto_valida}`.
2. `detectarSensiveis(foto)` devolve uma lista de regiões (rostos e placas). O back borra essas regiões com `sharp`.

**Validação** (`server/ia/validar.js`):
- Campos obrigatórios, categoria e prioridade dentro dos enumerados, `justificativa` com texto não vazio e limite de tamanho, `foto_valida` booleano.
- Inválido, em branco, com timeout ou com erro do provedor: grava `triagem_pendente = true`, categoria `outros` e prioridade `media` como valores provisórios, e mostra "triagem pendente" no painel.

**Modo simulado:** o aviso "modo simulado" vem de `GET /api/painel/meta` e aparece em uma faixa visível no app do cidadão e no painel. O campo `triagem.modo` registra a origem de cada triagem.

**Autoridade do servidor:** `PATCH` grava `categoria_final` e `prioridade_final` sem apagar os campos `_ia`. A listagem ordena por `prioridade_final`, quando existir, ou por `prioridade_ia`.

## 7. Front-end [C2]

**App do cidadão** (`/`), uma coluna, botões grandes:
1. Escolha de UF e município.
2. Botão grande "Tirar foto" (input com `capture="environment"`) e campo de descrição.
3. Tela de prévia: foto borrada, justificativa curta e dois botões: "Confirmar" e "Enviar outra foto".
4. Tela do protocolo, com opção de copiar.
5. Tela "Consultar protocolo", com o status em linguagem simples.

**Painel** (`/painel`), desktop primeiro:
- Esquerda: lista por prioridade. Direita: detalhe. No celular, as duas áreas viram telas empilhadas.
- Bloco de detalhe: foto, descrição, triagem da IA com justificativa, formulário de correção, seletor de status, e cartão de contratação com o link do PNCP.
- Aba "Resumo": tabela por categoria com ocorrências abertas e situação. Linhas com muitas ocorrências e sem contratação ganham destaque visual forte.
- Rodapé fixo com fonte, data do recorte e a limitação (R4.6). O texto da limitação é uma constante no código, para ficar idêntico ao pedido.

## 8. Segurança e privacidade

- Upload limitado a imagens (`jpeg`, `png`, `webp`) e a um tamanho máximo (por exemplo 8 MB). O tipo é verificado pelo conteúdo, não só pela extensão.
- EXIF removido antes de qualquer gravação.
- A chave da IA fica só no `.env` do back, nunca no front, e o `.env` fica no `.gitignore`. O repositório inclui `.env.example`.
- Limite de requisições nos endpoints públicos, para evitar abuso e gasto de crédito da IA.
- SQL com consultas parametrizadas.
- O endpoint público de protocolo devolve só status e data, sem triagem interna.
- Prévias não confirmadas expiram e seus arquivos são apagados.

## 9. Hipótese comercial [C4]

| Pergunta | Resposta |
|---|---|
| **Quem paga** | A prefeitura, por assinatura mensal por município. |
| **Pelo que paga** | Triagem automática das reclamações e visão de onde falta contratação publicada. |
| **Como testar** | Apresentar o painel com os dados do próprio município a uma secretaria de obras. Medir se ela usaria o painel para priorizar atendimentos e decidir a próxima licitação. |

Sinais para registrar no teste:
- A secretaria diz que usaria o painel para ordenar o atendimento da semana?
- A visão de lacunas muda a lista do que ela pensa em licitar?
- A prefeitura aceita pagar um valor mensal? Qual faixa?
- Qual percentual das triagens ela corrigiu? A taxa de correção sai dos campos `_ia` e `_final`.

## 10. Roteiro da demo [C3]

1. Abrir o app no celular, escolher Araranguá/SC e fotografar um poste apagado (foto do seed ou ao vivo).
2. Ver a foto borrada e confirmar. Anotar o protocolo.
3. No painel, abrir a ocorrência. A IA sugere `iluminacao` e a justificativa. O cartão mostra a licitação real de luminárias LED, com link do PNCP e data da consulta.
4. Trocar para Florianópolis. O resumo destaca categorias com várias ocorrências e sem contratação publicada.
5. Mudar o status para `encaminhada` e consultar o protocolo no celular.

## 11. Fase futura (fora do escopo agora)

Modo offline via PWA: service worker, fila no IndexedDB e envio quando a conexão voltar. Pontos de extensão já previstos: o envio passa por uma função única no front (`enviarOcorrencia`), que depois pode ser trocada por uma versão com fila.

## 12. Riscos

| Risco | Tratamento |
|---|---|
| PNCP bloqueia por excesso de chamadas | Coleta única por município, cache em SQLite, backoff |
| PNCP fora do ar na hora da demo | Rodar a coleta antes e usar o banco já populado |
| A IA falha ou não há chave | Modo simulado e triagem pendente |
| Palavras-chave geram falso positivo | Mostrar o trecho que casou e o rodapé de limitação |
| Dados de Florianópolis ou Araranguá diferem do esperado | Ajustar o roteiro, nunca os dados (R6.2) |
