# Dados mockados do front

O front roda sem back. Tudo que é falso está em `src/api/mock/`. Nenhuma tela importa os mocks diretamente: elas usam `api` de `src/api/index.js`.

## Como alternar entre mock e back real

1. Copie `.env.example` para `.env`.
2. Mude para `VITE_USE_MOCKS=false`.
3. Suba o back em `http://localhost:3001` (o proxy do Vite já aponta para lá).

`src/api/realApi.js` tem as mesmas funções do mock, com o formato de retorno esperado em comentário. Ele ainda não foi testado, porque o back não existe.

## O que é mock

| Id | O que é | Onde está | Como trocar pelo real |
|---|---|---|---|
| MOCK-1 | Municípios de SC (4 nomes, códigos IBGE reais, lista parcial) | `mockData.js` | `GET /api/ibge/ufs/{UF}/municipios` no back, que usa a API do IBGE |
| MOCK-2 | Municípios do seletor do painel (Florianópolis e Araranguá) | `mockData.js` | `GET /api/painel/municipios` (rota a criar no back, a partir da tabela `municipio`) |
| MOCK-3 | Contratação: só Araranguá/iluminação tem registro (licitação de exemplo, link genérico do PNCP). O resto vira "sem contratação publicada" | `mockData.js` (`CONTRATACOES_MOCK`) | Tabela `contratacao` preenchida pela coleta do PNCP. Cada item tem `mock: true`, que gera a etiqueta "dado de exemplo" na tela |
| MOCK-4 | Fotos de exemplo (SVG colorido) | `mockData.js` (`placeholderFoto`) | Fotos de `/seed/fotos`, já borradas pelo back |
| MOCK-5 | 10 ocorrências iniciais (7 em Florianópolis, 3 em Araranguá) com protocolo `ZEL-EXEMPLOnn` | `mockData.js` (`OCORRENCIAS_SEED`) | Tabelas `ocorrencia` e `triagem`, criadas pelo seed do back |
| MOCK-6 | Triagem da IA por palavras da descrição. Regras em `REGRAS_TRIAGEM_MOCK` | `mockData.js` e `mockApi.js` (`triarMock`) | Provedor de visão do back (ou a triagem fixa do modo simulado) |
| MOCK-7 | Senha do painel: `demo` | `mockData.js` | Senha do `.env` do back (questão aberta 1 da spec) |
| MOCK-8 | Borrar rostos e placas: **não é feito**. A foto só é reduzida a 640 px | `mockApi.js` (`arquivoParaDataUrl`) | Pipeline de imagem do back (`sharp`) |
| MOCK-9 | Banco: estado no `localStorage` (chave `zel_mock_db_v2`) e login no `sessionStorage`. Cidadão e painel só compartilham dados no mesmo navegador. Abas diferentes funcionam, mas a lista do painel não se atualiza sozinha: troque de tela ou recarregue (F5) | `mockApi.js` | SQLite no back |
| MOCK-10 | `GET meta`: sempre `modoSimulado: true`, `dataRecorte` = hoje | `mockApi.js` (`obterMeta`) | `GET /api/painel/meta`, com a data real da última coleta |
| MOCK-11 | Resumo: limite de lacuna fixo em 3, calculado no front mockado | `mockApi.js` (`obterResumo`) | `GET /api/painel/resumo` (o limite vem do back) |
| MOCK-12 | Seletor de UF lista os 27 estados, mas só SC tem municípios no mock | `constants.js` e `mockData.js` | O back devolve municípios de qualquer UF |

## Truques para testar no mock

- Descrição com `selfie`, `festa`, `comida`, `gato`, `cachorro` ou `churrasco`: a foto é rejeitada (`foto_valida = false`).
- Descrição com `pendente`: a ocorrência nasce com "triagem pendente".
- Descrição com `poste`, `lampada`, `buraco`, `lixo`, `galho`, `calcada`: a categoria e a prioridade saem das regras de `REGRAS_TRIAGEM_MOCK`.
- Para voltar ao seed: no console do navegador, `localStorage.removeItem('zel_mock_db_v2')` e recarregue a página.

## Aviso importante

Os dados de contratação mockados NÃO são dados do PNCP. A spec proíbe inventar contratos. Por isso a tela mostra "dado de exemplo" em cada um e o banner "dados de exemplo (mock)" fica no topo. Antes da apresentação, desligue o mock e use só dados reais.
