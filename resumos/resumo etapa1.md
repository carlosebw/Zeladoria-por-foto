# Resumo da etapa 1: Zeladoria por Foto

Data: 11/12/2026

Nesta etapa foram preparados o ambiente, a spec e o front com dados mockados. O back ainda não existe.

## 1. Ambiente

- Git 2.56.1 e Node.js v26.15.0 (npm 11.21.3), instalados com `winget`.
- Repositório privado `carlosebw/Zeladoria-por-foto` clonado em `C:\Users\hackathon.trainee21\HACKATON 11\Zeladoria-por-foto`, branch `main`, atualizado até o commit `92e039b Criar PROMPT.md`.
- Nada desta etapa foi commitado. As pastas `.kiro/`, `client/` e `resumos/` existem só nesta máquina.

## 2. Spec

A spec está em `.kiro/specs/zeladoria-por-foto/` e foi escrita a partir do `PROMPT.md`. Cada requisito leva a tag do critério da banca que atende: C1 clareza do problema, C2 valor para quem usa, C3 qualidade da demo, C4 hipótese comercial.

| Arquivo | Conteúdo |
|---|---|
| `requirements.md` | Problema e público (C1), app do cidadão R2 (C2), triagem por IA R3 (C2), painel R4 (C2), dados do PNCP R5 (C3), caso da demo R6 (C3), hipótese comercial R7 (C4), fora do escopo e questões abertas |
| `design.md` | Arquitetura, fluxo ponta a ponta, tabelas do SQLite, rotas da API, integração com PNCP e IBGE, triagem, telas, segurança, hipótese comercial, roteiro da demo e riscos |
| `tasks.md` | Fases 0 a 7: base, back e dados, triagem, API do painel, app do cidadão, painel, demo e visual. Cada tarefa aponta para os requisitos que cobre |

Questões abertas que ainda esperam resposta (seção 9 de `requirements.md`):
1. Proteger o painel com uma senha única no `.env`.
2. Exibir a categoria `outros` como "sem contratação publicada", com nota.
3. A IA detecta rostos e placas, e o back borra com `sharp`.
4. Buscar no PNCP uma janela de 12 meses.

## 3. Front-end (`client/`)

React 19, Vite 8 e React Router 7. As duas áreas do prompt ficam no mesmo projeto. O nome `client/` separa o front do back, que vai ficar em `server/`.

### Como rodar

```
cd "C:\Users\hackathon.trainee21\HACKATON 11\Zeladoria-por-foto\client"
npm install
npm run dev
```

- App do cidadão: http://localhost:5173/
- Painel da prefeitura: http://localhost:5173/painel (senha `demo` no modo mock)
- Para abrir no celular na mesma rede Wi-Fi: rodar `npm run dev -- --host` e usar o endereço "Network" que aparece no terminal.

### App do cidadão (mobile first)

| Rota | O que faz |
|---|---|
| `/` | Escolha de UF e município, botão "Tirar foto" que abre a câmera traseira (`capture="environment"`) e descrição de até 280 caracteres. Depois vem a prévia da foto com a triagem e os botões "Confirmar e enviar" e "Enviar outra foto". Por fim, o protocolo com botão de copiar |
| `/consultar` | Consulta pelo protocolo e mostra a linha de status: recebida, em análise, encaminhada, resolvida |

O app não pede nome, CPF, telefone nem e-mail. A faixa "modo simulado" aparece no topo.

### Painel da prefeitura (desktop primeiro)

| Rota | O que faz |
|---|---|
| `/painel/entrar` | Login com senha única |
| `/painel/ocorrencias` | Lista por prioridade (alta, média, baixa; a mais antiga primeiro), com etiqueta "Triagem pendente" quando for o caso |
| `/painel/ocorrencias/:id` | Detalhe com foto, descrição, triagem da IA com justificativa e situação de contratação da categoria (com link do PNCP e data da consulta). O servidor aceita a sugestão ou corrige categoria e prioridade, e muda o status |
| `/painel/resumo` | Ocorrências abertas por categoria e situação de contratação. Destaca as categorias com 3 ou mais ocorrências abertas e sem contratação |

O seletor de município fica no topo (Florianópolis e Araranguá). O rodapé fixo mostra a fonte, a data do recorte e o texto de limitação do prompt. Em telas de até 800 px, lista e detalhe viram telas separadas.

### Arquivos

```
client/
  MOCKS.md                lista de todos os mocks e como trocar cada um
  .env.example            VITE_USE_MOCKS=true
  vite.config.js          proxy de /api e /uploads para localhost:3001
  src/
    App.jsx               rotas
    constants.js          categorias, prioridades, status, situações, texto da limitação
    styles.css
    api/
      index.js            escolhe entre mock e back real
      realApi.js          cliente do back (escrito, não testado)
      mock/mockApi.js     API falsa, com estado no localStorage
      mock/mockData.js    dados falsos
    components/ui.jsx     faixa de modo simulado, etiquetas, datas
    pages/citizen/        CitizenLayout, Enviar, Consultar
    pages/painel/         PainelLayout, Entrar, Ocorrencias, Resumo
```

### Dados mockados

As telas não importam os mocks. Elas usam `api` de `src/api/index.js`. Para ligar o front no back, crie `client/.env` com `VITE_USE_MOCKS=false` e suba o back em `localhost:3001`.

A lista completa, com o arquivo e o substituto de cada mock, está em `client/MOCKS.md`. Em resumo:

| Id | Mock | Substituto real |
|---|---|---|
| MOCK-1 | 4 municípios de SC, com nomes e códigos IBGE reais | API do IBGE, chamada pelo back |
| MOCK-2 | Florianópolis e Araranguá no seletor do painel | Tabela `municipio` |
| MOCK-3 | Uma licitação de exemplo de iluminação em Araranguá. O resto aparece como "sem contratação publicada" | Coleta do PNCP |
| MOCK-4 | Fotos em SVG | Fotos de `/seed/fotos`, borradas pelo back |
| MOCK-5 | 10 ocorrências (7 em Florianópolis, 3 em Araranguá) | Seed do back |
| MOCK-6 | Triagem por palavras da descrição | Provedor de visão |
| MOCK-7 | Senha `demo` | Senha do `.env` do back |
| MOCK-8 | Foto só reduzida, sem borrar | `sharp` no back |
| MOCK-9 | Estado no `localStorage` | SQLite |
| MOCK-10 | Sempre em modo simulado, com recorte na data de hoje | Data da última coleta |
| MOCK-11 | Limite de lacuna fixo em 3 | Valor configurado no back |
| MOCK-12 | Só SC tem municípios | IBGE para qualquer UF |

Truques para testar no mock:
- Descrição com `selfie`, `festa`, `comida`, `gato`, `cachorro` ou `churrasco`: a foto é rejeitada.
- Descrição com `pendente`: a ocorrência nasce com "triagem pendente".
- Descrição com `poste`, `lampada`, `buraco`, `lixo`, `galho` ou `calcada`: a categoria sai das regras do mock.
- Para voltar ao estado inicial: rodar `localStorage.removeItem('zel_mock_db_v2')` no console do navegador e recarregar.

## 4. O que o front cobre da spec

| Requisito | Situação |
|---|---|
| R1 problema e público | Registrado no `requirements.md`, seção 1 |
| R2.1 câmera direta, uma coluna, botões grandes | Feito |
| R2.2 descrição e município pelo IBGE | Tela feita, lista mockada (MOCK-1) |
| R2.3 prévia com rostos e placas borrados | Tela feita. A foto não é borrada (MOCK-8) |
| R2.4 protocolo e consulta de status | Feito |
| R2.5 sem dados pessoais | Feito no front. A remoção de EXIF fica no back |
| R2.6 aviso de foto inválida | Feito, com regra mockada |
| R3.1, R3.2, R3.5 triagem, triagem pendente, modo simulado | Telas feitas, triagem mockada (MOCK-6). A validação do JSON fica no back |
| R3.3 servidor aceita ou corrige | Feito. A sugestão original da IA é mantida |
| R3.4, R3.6 IA só no back, falha vira triagem pendente | Back, não iniciado |
| R4.1 lista por prioridade | Feito |
| R4.2 detalhe com contratação | Feito, contratação mockada (MOCK-3) |
| R4.3 mudança aparece para o cidadão | Feito, só no mesmo navegador (MOCK-9) |
| R4.4 resumo com lacunas | Feito |
| R4.5 painel no celular | Layout feito, não testado em aparelho |
| R4.6 rodapé fixo | Feito |
| R5 e R6 dados reais e seed | Back, não iniciado |
| R7 hipótese comercial | Registrada no `design.md`, seção 9 |

## 5. Verificação

- `npm run build` roda sem erros.
- O servidor de desenvolvimento subiu, e `/`, `/painel` e os módulos do painel responderam 200.
- Os códigos IBGE do mock foram conferidos na API do IBGE. O de Araranguá estava errado (4201307, que é Araquari) e foi corrigido para 4201406. A chave do `localStorage` mudou para `zel_mock_db_v2`, para descartar o estado antigo.
- Não verificado: uso das telas no navegador, teste em celular e o `realApi.js` (o back não existe).

## 6. Pendências e pontos de atenção

- **Ordem das tarefas.** A spec manda fazer o back primeiro. Esta etapa fez o front primeiro, com mocks, por decisão do time. O `tasks.md` ainda não registra esse progresso.
- **Back não iniciado.** Faltam as fases 0 a 3 do `tasks.md`.
- **Demo em dois aparelhos.** Com mock, o celular e o computador não compartilham dados. O fluxo "celular envia, painel mostra" só funciona com o back.
- **Contratação de exemplo.** O MOCK-3 não é dado do PNCP e não pode aparecer na apresentação.
- **Sem link para o painel.** O app do cidadão não leva ao painel. É preciso digitar `/painel` no endereço.
- **Contrato entre front e back**, a acertar quando o back for feito:
  - O app do cidadão chama `GET /api/painel/meta` sem senha para mostrar "modo simulado", e o login do painel usa a mesma rota para testar a senha. Se o back proteger tudo em `/api/painel/*`, a faixa some do app do cidadão. A solução provável é uma rota pública `GET /api/meta` só para o aviso.
  - O front usa `GET /api/painel/municipios`, que não está no design.
  - A lista e o resumo do painel enviam `?municipio=<código IBGE>`, que não está no design.
  - A senha do painel vai no cabeçalho `X-Painel-Senha`.
  - `POST /api/ocorrencias/previa` envia `multipart/form-data` com os campos `foto`, `descricao` e `municipioIbge`.
  - `PATCH /api/painel/ocorrencias/:id` recebe `{ aceitar, categoriaFinal, prioridadeFinal, status }`.
- **Git.** `.kiro/`, `client/` e `resumos/` ainda não foram commitados.

## 7. Próxima etapa sugerida

1. Responder as quatro questões abertas da spec.
2. Fazer o back (fases 0 a 3 do `tasks.md`), seguindo o contrato da seção 6.
3. Trocar `VITE_USE_MOCKS` para `false` e testar o fluxo ponta a ponta em dois aparelhos.
