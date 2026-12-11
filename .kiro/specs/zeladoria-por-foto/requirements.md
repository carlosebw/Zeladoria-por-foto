# Requisitos: Zeladoria por Foto

> **Versão anterior (etapa 1). Não use como plano.** Esta spec descreve o app do cidadão com Florianópolis e Araranguá, IBGE, licitações e SQLite. O escopo atual é o fiscal de contrato, com Joinville como caso da demo e só a API de contratos do PNCP. Veja [README.md](../../../README.md) e [ETAPAS.md](../../../ETAPAS.md).

Protótipo de hackathon. Cada requisito traz a tag do critério da banca que ele atende:

- **[C1]** Clareza do problema
- **[C2]** Valor para quem usa
- **[C3]** Qualidade da demo com dados reais
- **[C4]** Hipótese comercial

## 1. Problema e público [C1]

**Público:** servidor da secretaria de zeladoria/obras de uma prefeitura.
**Quem envia:** o cidadão, pelo celular.
**Tarefa difícil:** as reclamações chegam soltas, sem triagem. O servidor não sabe rapidamente o que é urgente, nem se a prefeitura já tem contrato ou licitação para aquele tipo de problema.

**Critério de sucesso do protótipo:** em menos de 1 minuto, o servidor vê as ocorrências ordenadas por urgência e sabe, para cada categoria, se existe contratação publicada.

## 2. App do cidadão (mobile first) [C2]

**R2.1** Como cidadão, quero abrir a câmera direto do botão de envio, para registrar o problema sem etapas extras.
- A tela usa uma coluna e botões grandes.
- O campo de foto é `<input type="file" accept="image/*" capture="environment">`.

**R2.2** Como cidadão, quero informar descrição curta e município, para a prefeitura certa receber o caso.
- O seletor de UF e município usa a API do IBGE: `https://servicodados.ibge.gov.br/api/v1/localidades/estados/{UF}/municipios`.
- A descrição tem limite de 280 caracteres.

**R2.3** Como cidadão, quero ver a foto com rostos e placas borrados antes de confirmar, para ter certeza de que minha privacidade e a de terceiros estão protegidas.
- Ao enviar, o sistema mostra a foto já borrada.
- O cidadão escolhe entre **confirmar** e **reenviar outra foto**.
- Só a versão borrada é gravada de forma definitiva.

**R2.4** Como cidadão, quero receber um número de protocolo e consultar o status com ele.
- Status possíveis: `recebida`, `em_analise`, `encaminhada`, `resolvida`.
- A consulta por protocolo não exige login.

**R2.5** O sistema não pede nem armazena nome, CPF, telefone, e-mail ou qualquer dado pessoal.
- Os metadados EXIF da foto (incluindo GPS) são removidos.

**R2.6** Se a IA indicar `foto_valida = false`, o cidadão recebe um aviso claro de que a foto não parece um problema urbano e pode reenviar. A ocorrência não é criada.

## 3. Triagem por IA (a IA sugere, o servidor decide) [C2]

**R3.1** Para cada foto e descrição, a IA devolve um JSON com:
- `categoria`: `iluminacao`, `buraco`, `lixo`, `poda`, `calcada` ou `outros`
- `prioridade`: `alta`, `media` ou `baixa`
- `justificativa`: uma frase explicando a decisão
- `foto_valida`: booleano

**R3.2** O back valida o JSON (campos, tipos e valores permitidos). Se vier inválido, a ocorrência é criada com `triagem_pendente = true` e vai para análise manual. A demo não pode quebrar por causa disso.

**R3.3** A IA só sugere. O servidor pode aceitar ou corrigir categoria e prioridade. O sistema guarda a sugestão original e a decisão final, para medir a taxa de acerto da IA.

**R3.4** A API de visão é chamada apenas pelo back. Provedor e chave vêm do `.env`.

**R3.5** Sem chave configurada, o sistema entra em **modo simulado**:
- Devolve triagem fixa e determinística.
- Mostra o aviso visível "modo simulado" no app do cidadão e no painel.
- O fluxo continua funcionando de ponta a ponta.

**R3.6** Falha ou timeout da API de visão cai no mesmo tratamento de R3.2 (triagem pendente), sem erro para o cidadão.

## 4. Painel da prefeitura (desktop primeiro, utilizável no celular) [C2]

**R4.1** Lista de ocorrências ordenada por prioridade (alta, media, baixa) e, dentro dela, da mais antiga para a mais nova. Ocorrências com triagem pendente aparecem em destaque.

**R4.2** Detalhe da ocorrência com:
- foto (versão borrada), descrição, município, protocolo e data
- triagem da IA com a justificativa
- situação de contratação da categoria no município: `contrato vigente`, `licitação em andamento` ou `sem contratação publicada`
- link da publicação original no PNCP e data da consulta, quando houver

**R4.3** O servidor pode aceitar ou corrigir a triagem e alterar o status. A mudança aparece na consulta do cidadão (R2.4).

**R4.4** Resumo por categoria, com número de ocorrências abertas e situação de contratação. Destaca em evidência as categorias com muitas ocorrências e nenhuma contratação, para apoiar a decisão do que licitar.
- "Muitas" é um limite configurável (valor inicial: 3 ocorrências abertas).

**R4.5** O painel fica funcional em tela de celular (sem quebrar o layout), mesmo sendo desenhado primeiro para desktop.

**R4.6** Rodapé fixo com:
- fonte dos dados (PNCP e IBGE)
- data do recorte
- a limitação: "nem todo município publica suas contratações no PNCP e a relação categoria x contrato é feita por palavras-chave, portanto aproximada"

## 5. Dados reais de contratação [C3]

**R5.1** Todo dado de contratação vem do PNCP. É proibido inventar contratos, valores ou empresas.

**R5.2** Contratos: `https://pncp.gov.br/api/consulta/v1/contratos`
- Parâmetros: `cnpjOrgao`, `dataInicial` e `dataFinal` (AAAAMMDD), `pagina`, `tamanhoPagina` (até 500).
- A categoria é relacionada por palavras-chave em `objetoContrato`.

**R5.3** Licitações: `https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao`
- Parâmetros: `dataInicial`, `dataFinal`, `codigoModalidadeContratacao` (6 = pregão eletrônico, 8 = dispensa), `uf`, `codigoMunicipioIbge`, `pagina`, `tamanhoPagina` (até 50).
- A categoria é relacionada por palavras-chave em `objetoCompra`.

**R5.4** O código IBGE do município é obtido pela API do IBGE, nunca fixado no código.

**R5.5** O PNCP é consultado uma vez por município e o resultado é guardado no SQLite e reutilizado. Em caso de erro 429, o sistema espera e tenta de novo (backoff exponencial, com número máximo de tentativas).

**R5.6** Cada registro de contratação guarda e exibe: link da publicação original no PNCP, data da consulta e o trecho do objeto que casou com a palavra-chave.

**R5.7** Regra de situação por categoria e município (da mais forte para a mais fraca):
1. `contrato vigente`: há contrato casado e a data de hoje está dentro da vigência.
2. `licitação em andamento`: há contratação casada ainda aberta, sem contrato vigente.
3. `sem contratação publicada`: nenhum dos casos acima.

## 6. Caso concreto da demo [C3]

**R6.1** O seed carrega dados reais de dois municípios:

| Município | CNPJ do órgão | Resultado esperado |
|---|---|---|
| Florianópolis/SC (IBGE 4205407) | 82892282000143 | Sem contratação de zeladoria publicada no PNCP. O painel mostra a lacuna. |
| Araranguá/SC | 82911249000113 | Licitação real de luminárias públicas LED. Uma foto de poste apagado encontra essa licitação. |

**R6.2** O resultado esperado acima é uma hipótese. O seed grava o que o PNCP devolver. Se o resultado divergir, a equipe ajusta o roteiro da demo, nunca os dados.

**R6.3** O seed usa fotos reais, sem pessoas e sem placas, na pasta `/seed/fotos` (preenchida pelo time). O seed cria ocorrências em Florianópolis suficientes para disparar o destaque de lacuna (R4.4) e ao menos uma de iluminação em Araranguá.

**R6.4** A demo roda o fluxo completo: celular envia, IA tria, painel mostra, servidor encaminha, cidadão vê o novo status.

## 7. Hipótese comercial [C4]

**R7.1** O design registra quem paga, pelo que paga e como testar (ver `design.md`, seção 9), para uso na apresentação. Não gera código.

## 8. Fora do escopo agora (fase futura)

- Modo offline via PWA, com service worker e fila no IndexedDB, enviando quando a conexão voltar.
- App nativo.
- Login de servidores com perfis, múltiplas secretarias e integração com sistemas da prefeitura.

## 9. Questões abertas para sua revisão

1. **Acesso ao painel.** O pedido não fala de autenticação. Proposta mínima: uma senha única do painel no `.env`. Sem isso, qualquer pessoa com a URL altera status. Aceita?
2. **Categoria `outros`.** Não tem palavras-chave de contratação. Proposta: exibir "sem contratação publicada" com a nota "categoria sem relação automática". Aceita?
3. **Borrar rostos e placas.** APIs de visão detectam regiões, mas não borram. Proposta: a IA devolve as regiões e o back borra com a biblioteca `sharp`. No modo simulado não há detecção real, então o aviso "modo simulado" cobre isso e as fotos do seed já são limpas. Aceita?
4. **Janela de datas do PNCP.** Proposta: últimos 12 meses, configurável. A equipe confirma se a API aceita essa janela numa só chamada ou se precisa dividir em partes.
