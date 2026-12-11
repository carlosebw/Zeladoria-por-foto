# Tarefas: Zeladoria por Foto

> **Versão anterior (etapa 1). Não use como plano.** Esta spec descreve o app do cidadão com Florianópolis e Araranguá, IBGE, licitações e SQLite. O escopo atual é o fiscal de contrato, com Joinville como caso da demo e só a API de contratos do PNCP. Veja [README.md](../../../README.md) e [ETAPAS.md](../../../ETAPAS.md).

Ordem: back e dados, depois triagem da IA, depois o fluxo das duas telas, e o visual por último. O objetivo é funcionar ponta a ponta antes de ficar bonito.

Tags: **[C1]** a **[C4]** indicam o critério da banca. `R` indica o requisito.

## Fase 0. Base do projeto

- [ ] 0.1 Criar a estrutura `/client`, `/server`, `/seed/fotos`, com `.gitignore`, `.env.example` (provedor, chave, modelo, CNPJs, senha do painel, janela de datas) e README com como rodar. _R3.4, R3.5_
- [ ] 0.2 Inicializar o servidor Express com SQLite, carregando o `.env`, e a rota `GET /api/saude`. _R3.4_
- [ ] 0.3 Criar o schema do SQLite (`municipio`, `ocorrencia`, `triagem`, `previa`, `contratacao`, `coleta`) com migração simples. _R2.5, R5.6_

## Fase 1. Back e dados reais (IBGE, PNCP, seed) [C3]

- [ ] 1.1 Cliente IBGE: listar municípios por UF e resolver o código IBGE por nome, com cache local. Rota `GET /api/ibge/ufs/:uf/municipios`. _R2.2, R5.4_
- [ ] 1.2 Explorar a API do PNCP à mão (sem código de produção) e registrar em nota: campos reais de situação, vigência e encerramento de proposta, limite da janela de datas, e o formato do link da publicação. Isso fecha a questão aberta 4 e define os campos da tarefa 1.5. _R5.2, R5.3_
- [ ] 1.3 Cliente PNCP de contratos: paginação, intervalo entre páginas, backoff em 429 com limite de tentativas. _R5.2, R5.5_
- [ ] 1.4 Cliente PNCP de licitações: modalidades 6 e 8, filtro por `uf` e `codigoMunicipioIbge`, paginação, backoff. _R5.3, R5.5_
- [ ] 1.5 Módulo de palavras-chave e normalização de texto (sem acento, minúsculas). Relacionar `objetoContrato` e `objetoCompra` às categorias e guardar o trecho que casou. _R5.2, R5.3, R5.6_
- [ ] 1.6 Serviço de coleta: para um município, buscar contratos e licitações uma vez, gravar em `contratacao` com link e data da consulta, registrar em `coleta`, e não repetir enquanto houver coleta recente. Rota `POST /api/admin/coleta/:ibge`. _R5.1, R5.5, R5.6_
- [ ] 1.7 Serviço de situação por categoria e município (contrato vigente, licitação em andamento, sem contratação publicada), com o registro que justificou o resultado. _R5.7_
- [ ] 1.8 Script de seed: cadastrar Florianópolis e Araranguá (código IBGE obtido pela API), rodar a coleta real e guardar o resultado. Verificar e registrar o que o PNCP devolveu para cada um (hipótese de R6.1). _R6.1, R6.2_
- [ ]* 1.9 Testes unitários: normalização e palavras-chave, regra de situação (incluindo datas de vigência), e backoff do cliente com 429 simulado. _R5.5, R5.7_

**Ponto de verificação:** `GET` de situação por categoria devolve dados reais e links do PNCP para os dois municípios.

## Fase 2. Triagem por IA [C2]

- [ ] 2.1 Definir a interface do provedor de IA (`triar`, `detectarSensiveis`) e a implementação simulada, com aviso de modo simulado em `GET /api/painel/meta`. _R3.1, R3.5_
- [ ] 2.2 Validador do JSON de triagem (campos, tipos, enumerados, tamanho da justificativa) com resultado "triagem pendente" para qualquer falha. _R3.2_
- [ ] 2.3 Implementação do provedor real, escolhido por `IA_PROVEDOR`, com timeout e tratamento de erro caindo em triagem pendente. _R3.4, R3.6_
- [ ] 2.4 Pipeline de imagem: validar tipo e tamanho, remover EXIF, borrar as regiões detectadas com `sharp`, e gravar só a versão borrada. _R2.3, R2.5_
- [ ] 2.5 Rota `POST /api/ocorrencias/previa`: pipeline de imagem, triagem, rejeição com aviso quando `foto_valida = false`, e gravação da prévia com expiração. _R2.3, R2.6, R3.1_
- [ ] 2.6 Rota `POST /api/ocorrencias/:previaId/confirmar`: cria a ocorrência, a triagem e o protocolo aleatório, e apaga a prévia. Limpeza das prévias expiradas. _R2.4_
- [ ]* 2.7 Testes unitários: validador com JSON válido e vários inválidos, e modo simulado sem chave. _R3.2, R3.5_

**Ponto de verificação:** com `curl` ou cliente HTTP, enviar uma foto do seed, confirmar e receber um protocolo, em modo simulado e (se houver chave) em modo real.

## Fase 3. API do painel e consulta do cidadão [C2]

- [ ] 3.1 Proteção das rotas `/api/painel/*` com a senha única do `.env` (sujeito à resposta da questão aberta 1). _R4.3_
- [ ] 3.2 `GET /api/painel/ocorrencias`: lista ordenada por prioridade final ou da IA, depois por data, com triagem pendente em destaque. _R4.1_
- [ ] 3.3 `GET /api/painel/ocorrencias/:id`: detalhe com triagem e situação de contratação da categoria no município. _R4.2_
- [ ] 3.4 `PATCH /api/painel/ocorrencias/:id`: corrigir categoria e prioridade (mantendo a sugestão original) e mudar o status. Validar os valores permitidos. _R3.3, R4.3_
- [ ] 3.5 `GET /api/painel/resumo`: contagem de abertas por categoria, situação de contratação e marca de lacuna conforme o limite configurável. _R4.4_
- [ ] 3.6 `GET /api/protocolos/:protocolo`: status público sem dados internos, e limite de requisições nos endpoints públicos. _R2.4_
- [ ] 3.7 Seed de ocorrências: ler `/seed/fotos`, enviar cada foto pelo mesmo pipeline e criar ocorrências em Florianópolis (para disparar a lacuna) e em Araranguá (iluminação). _R6.3_
- [ ]* 3.8 Testes de integração: fluxo prévia, confirmação, `PATCH` de status e consulta pelo protocolo. _R6.4_

**Ponto de verificação:** o fluxo completo funciona só pela API.

## Fase 4. App do cidadão (React + Vite) [C2]

- [ ] 4.1 Criar o projeto Vite com React, rotas (`/` e `/painel`), cliente de API e proxy para o back. _R2.1_
- [ ] 4.2 Tela de envio: UF, município (IBGE), botão de câmera com `capture="environment"`, descrição, e envio para a prévia. Função única `enviarOcorrencia`. _R2.1, R2.2_ (a função única prepara a fase futura de PWA, design seção 11)
- [ ] 4.3 Tela de prévia: foto borrada, justificativa, botões "Confirmar" e "Enviar outra foto", e tratamento de `foto_valida = false` com aviso. _R2.3, R2.6_
- [ ] 4.4 Tela de protocolo (com copiar) e tela de consulta de status em linguagem simples. _R2.4_
- [ ] 4.5 Faixa visível "modo simulado" quando o `meta` indicar. _R3.5_

## Fase 5. Painel da prefeitura [C2, C3]

- [ ] 5.1 Tela de acesso (senha única) e layout com lista e detalhe. _R4.1, R4.5_
- [ ] 5.2 Lista por prioridade, com destaque para triagem pendente. _R4.1_
- [ ] 5.3 Detalhe: foto, descrição, triagem da IA com justificativa, cartão de contratação com link do PNCP e data da consulta. _R4.2, R5.6_
- [ ] 5.4 Ações do servidor: aceitar ou corrigir a triagem e alterar o status. _R3.3, R4.3_
- [ ] 5.5 Aba de resumo por categoria com destaque de lacunas. _R4.4_
- [ ] 5.6 Rodapé fixo com fonte, data do recorte e a limitação. _R4.6_
- [ ] 5.7 Verificar o layout do painel em largura de celular (nada quebrado). _R4.5_

**Ponto de verificação:** o roteiro da demo (design, seção 10) roda inteiro, sem passos manuais fora da interface.

## Fase 6. Demo e apresentação [C3, C4]

- [ ] 6.1 Ensaiar o roteiro da demo duas vezes, em modo simulado e em modo real, e anotar o que diverge do esperado. _R6.2, R6.4_
- [ ] 6.2 Rodar a coleta do PNCP antes da apresentação e confirmar que o banco já tem os dados (sem depender do PNCP ao vivo). _R5.5_
- [ ] 6.3 Preparar os slides do problema, do valor, da demo e da hipótese comercial (design, seção 9). _R1, R7.1_

## Fase 7. Visual (por último)

- [ ] 7.1 Ajustar tipografia, cores e espaçamento do app do cidadão e do painel, mantendo botões grandes e contraste legível.
- [ ] 7.2 Destaques visuais de prioridade, de triagem pendente e de lacuna de contratação.
- [ ] 7.3 Estados de carregamento, de erro e de lista vazia.

## Fase futura (não fazer agora)

- Modo offline via PWA: service worker, fila no IndexedDB e envio quando a conexão voltar.

---

Tarefas com `*` são testes opcionais. Podem ser puladas para chegar mais rápido ao protótipo funcional.
