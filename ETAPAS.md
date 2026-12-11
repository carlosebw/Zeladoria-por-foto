# Etapas e divisão do trabalho

Duas pessoas trabalham em paralelo:

- **FRONT:** telas em `client/` (React + Vite).
- **BACK:** dados do PNCP e API em `server/` (Node + Express).

As duas partes só se encontram pelo **formato de troca** (seção 4). Enquanto o back não estiver pronto, o front usa mocks com o mesmo formato. O escopo e o porquê de cada decisão estão no [README.md](README.md).

---

## 1. Antes de começar (os dois, uma vez)

1. Fazer o merge do PR da branch `readme-fixture-pncp-joinville` na `main`. É ela que traz este arquivo, o README e os contratos reais de Joinville.
2. Atualizar a `main` local:
   ```
   git switch main
   git pull
   ```
3. Conferir a identidade do Git, para os commits saírem com o nome certo:
   ```
   git config user.name
   git config user.email
   ```
4. Ter o Node.js instalado (`node --version`). O front roda com `cd client`, `npm install` e `npm run dev`.

---

## 2. Quem mexe em quê

| Caminho | Dono | Regra |
|---|---|---|
| `client/` | FRONT | Só o FRONT edita. |
| `client/src/api/mock/contratos_joinville_2026.json` | BACK | Arquivo gerado. Só muda rodando `scripts/gerar-fixture-pncp.ps1`. Ninguém edita à mão. |
| `server/` | BACK | Só o BACK edita. |
| `scripts/`, `data/` | BACK | Só o BACK edita. `data/bruto/` não vai para o Git. |
| `README.md`, `ETAPAS.md`, `.gitignore`, `.gitattributes` | Os dois | Avisar o outro antes. Mudar em commit pequeno e separado. |
| Seção 4 deste arquivo (formato de troca) | Os dois | Só muda com os dois de acordo, em PR próprio. |
| `.kiro/specs/`, `PROMPT.md` | Ninguém | Versão anterior. Não usar como plano. |

Se precisar mudar algo que é do outro, peça para ele. Não edite.

---

## 3. Regras de Git (para o push não dar errado)

**Ninguém faz commit direto na `main`.** Cada tarefa ganha uma branch própria:

- FRONT: `front/<tarefa>`, por exemplo `front/tela-contratos`
- BACK: `back/<tarefa>`, por exemplo `back/api-radar`

### Começar uma tarefa
```
git switch main
git pull
git switch -c front/tela-contratos
```

### Durante a tarefa
Faça commits pequenos e frequentes, com mensagem que diga o que mudou:
```
git add client/
git commit -m "Tela de contratos por empresa"
```
Use `git add` só na sua pasta. Evite `git add .`, porque ele pode levar arquivos do outro, o `.env` ou o `node_modules`.

### Antes de dar push
Traga o que o outro já juntou na `main` e coloque seus commits por cima:
```
git fetch origin
git rebase origin/main
```
Se aparecer conflito:
- **Conflito em arquivo seu:** resolva, depois rode `git add <arquivo>` e `git rebase --continue`.
- **Conflito em arquivo do outro:** pare com `git rebase --abort` e chame o outro.

Rode o projeto e confira que nada quebrou. Depois:
```
git push -u origin front/tela-contratos
```
Se você já tinha dado push dessa branch antes do rebase, use `git push --force-with-lease`. Isso só vale na sua branch, nunca na `main`.

### Juntar na main
1. Abra o Pull Request no GitHub (o link aparece no terminal depois do push).
2. O outro dá uma olhada rápida. Se ele estiver ocupado, você mesmo pode fazer o merge, desde que só tenha mexido na sua pasta.
3. Depois do merge, volte para a `main` e atualize:
   ```
   git switch main
   git pull
   git branch -d front/tela-contratos
   ```

### Push rejeitado
A mensagem `! [rejected] ... (fetch first)` ou `non-fast-forward` quer dizer que a branch remota andou. Rode `git fetch origin`, depois `git rebase origin/main`, e tente o push de novo. Nunca use `--force` na `main`.

### Nunca vai para o Git
`.env`, `node_modules/`, `dist/`, `data/bruto/` e fotos com rosto, placa ou EXIF. O `.gitignore` da raiz já cobre os quatro primeiros.

### Ritmo
Juntem na `main` pelo menos no fim de cada etapa (seção 5). Branch que fica dias sem merge vira conflito.

---

## 4. Formato de troca (contrato da API)

O back serve em `http://localhost:3001`. O proxy do Vite já manda `/api` para lá.

**Decisão da prova de conceito:** as ocorrências ficam no front, no `localStorage`, mesmo com o back ligado. O back serve só contratos, radar, metadados, a chamada ao vivo e a classificação. Isso deixa o back pequeno e evita banco de dados agora.

**Valores fixos:**
- `categoria`: `iluminacao`, `buraco`, `drenagem`, `lixo`, `poda`, `calcada`, `outros`. "buraco" cobre a manutenção do calçamento de vias.
- `prioridade`: `alta`, `media`, `baixa`
- `situacao` do contrato:
  - `vigente`: vence em mais de 90 dias.
  - `vence_90d`: vence em 0 a 90 dias.
  - `vencido`: já venceu.
- Datas: `AAAA-MM-DD`. Data e hora: ISO com fuso, por exemplo `2026-12-11T10:58:17-03:00`.
- `dias_para_vencer` é calculado pelo back no dia da chamada, no fuso de Brasília.
- Erro: status HTTP 4xx ou 5xx com corpo `{ "erro": "mensagem para a tela" }`.

### Contrato normalizado
É o mesmo formato de cada item de `contratos_joinville_2026.json`. A API acrescenta `dias_para_vencer` e `situacao`.
```json
{
  "id_pncp": "83169623000110-2-000088/2026",
  "numero": "052/2026",
  "objeto": "Contratação eventual de serviços de reparos em redes de drenagem, para as Unidades Regionais de Obras.",
  "categoria": "drenagem",
  "natureza": "servico",
  "regional": null,
  "empresa": { "nome": "EMPREITEIRA DE MAO DE OBRA ADRIMAR LTDA", "cnpj": "03574370000120" },
  "valor": 150745.45,
  "vigencia_inicio": "2026-01-20",
  "vigencia_fim": "2027-01-20",
  "compra_id_pncp": "83169623000110-1-000145/2024",
  "trecho_casado": "reparos em redes de drenagem",
  "link": "https://pncp.gov.br/app/contratos/83169623000110/2026/88",
  "dias_para_vencer": 40,
  "situacao": "vence_90d"
}
```
O campo `regional` é sempre `null`, porque o PNCP não informa a regional. O front mostra "não informado no PNCP".

### `GET /api/meta`
```json
{
  "fonte": "PNCP, API de consulta de contratos",
  "municipio": "Joinville",
  "cnpj_orgao": "83169623000110",
  "janela": ["2026-01-01", "2026-12-11"],
  "data_recorte": "2026-12-11",
  "baixado_em": "2026-12-11T10:58:17-03:00",
  "total_registros": 2723,
  "limitacoes": [
    "Só contratos publicados no PNCP no recorte. Contratos antigos podem não estar no PNCP.",
    "A relação entre tipo de problema e contrato é feita por palavras-chave, portanto aproximada.",
    "O PNCP não informa a regional de cada contrato."
  ]
}
```

### `GET /api/contratos?categoria=drenagem`
Devolve só os contratos vigentes da categoria, agrupados por CNPJ e ordenados pelo fim da vigência. Uma categoria fora da lista devolve 400.
```json
{
  "data_recorte": "2026-12-11",
  "categoria": "drenagem",
  "total": 57,
  "por_empresa": [
    {
      "cnpj": "03574370000120",
      "nome": "EMPREITEIRA DE MAO DE OBRA ADRIMAR LTDA",
      "contratos": [ { "...": "contrato normalizado" } ]
    }
  ]
}
```
Uma categoria sem contrato devolve `"total": 0` e `"por_empresa": []`. O front mostra "não encontrado no PNCP".

O mesmo CNPJ aparece com grafias diferentes no PNCP, como "KURCHAKI COMERCIO..." e "KURCHAKI COM...". O back agrupa pelo CNPJ e usa a grafia mais frequente em `nome`.

### `GET /api/radar`
Traz uma linha por categoria, inclusive as que têm zero contratos.
```json
{
  "data_recorte": "2026-12-11",
  "limite_dias": 90,
  "linhas": [
    {
      "categoria": "drenagem",
      "vigentes": 57,
      "vence_90d": 10,
      "valor_vigente": 15052578.23,
      "proximo_vencimento": "2027-01-20",
      "empresas": ["CCT CONSTRUTORA DE OBRAS LTDA", "EMPREITEIRA DE MAO DE OBRA ADRIMAR LTDA", "KURCHAKI COMERCIO, TERRAPLENAGEM E LOCACAO DE MAQUINAS LTDA"]
    },
    { "categoria": "iluminacao", "vigentes": 0, "vence_90d": 0, "valor_vigente": 0, "proximo_vencimento": null, "empresas": [] }
  ]
}
```

### `GET /api/pncp/ao-vivo`
Faz uma chamada pequena ao PNCP (`pagina=1&tamanhoPagina=10`) com timeout de 15 s.
```json
{ "ok": true, "total_registros": 2723, "ms": 700 }
```
```json
{ "ok": false, "erro": "PNCP não respondeu em 15 s. Usando o cache de 11/12/2026." }
```

### `POST /api/classificar`
Recebe `multipart/form-data` com os campos `foto` (imagem de até 8 MB) e `descricao` (até 280 caracteres).
```json
{ "tipo": "drenagem", "prioridade": "alta", "justificativa": "Boca de lobo obstruída com risco de alagamento.", "modo": "ia" }
```
`modo` vale `"regra"` quando a IA falhou ou não há chave. Nesse caso o back classificou por palavras da descrição, e a tela mostra isso.

### Ocorrência (só no front)
```json
{
  "id": "OC-0001",
  "criada_em": "2026-12-11T14:30:00-03:00",
  "foto": "data URL reduzida, sem EXIF",
  "descricao": "Boca de lobo entupida, água na pista",
  "bairro": "Centro",
  "endereco": "Rua ..., altura do nº ...",
  "ia": { "tipo": "drenagem", "prioridade": "alta", "justificativa": "...", "modo": "ia" },
  "tipo": "drenagem",
  "prioridade": "alta",
  "contrato_id": "83169623000110-2-000088/2026",
  "status_contrato": "encontrado"
}
```
- `ia` guarda a sugestão original. `tipo` e `prioridade` guardam a decisão do fiscal.
- `status_contrato` vale `encontrado` ou `nao_encontrado_no_pncp`.

---

## 5. Etapas

Combinem o horário de fim de cada etapa. No fim de cada uma, os dois fazem merge na `main`.

### Etapa 0. Base

| FRONT | BACK |
|---|---|
| Rodar o front atual e ler a seção 4. | Criar `server/` com Express na porta 3001, `.env.example` (`PORT`, `PNCP_CNPJ`, `IA_PROVEDOR`, `IA_API_KEY`, `IA_MODELO`) e `GET /api/saude`. |
| Criar no mock as funções do formato de troca: `obterMeta`, `listarContratos({ categoria })`, `obterRadar`, `consultarPncpAoVivo`, `classificar({ foto, descricao })`. Elas leem `contratos_joinville_2026.json` e devolvem exatamente os JSONs da seção 4. | `GET /api/meta` lendo a fixture. |

**Pronto quando:** o front chama as funções novas do mock e recebe os JSONs da seção 4, e `curl http://localhost:3001/api/meta` responde.

### Etapa 1. Dados

| FRONT | BACK |
|---|---|
| Tirar o contrato inventado do mock (`MOCK-3`, a licitação de exemplo de Araranguá). Atualizar `client/MOCKS.md`. | Carga do PNCP em Node (`server/pncp/`), seguindo `scripts/gerar-fixture-pncp.ps1`: pausa de 4 s entre páginas, nova tentativa em 429 e 504, páginas brutas em `data/bruto/`. |
| Adicionar `drenagem` às categorias e às regras da triagem do mock (boca de lobo, bueiro, alagamento, drenagem). | Normalização com as mesmas regras do script: categoria, natureza, descarte de quem não é pessoa jurídica e das correções manuais, link, agrupamento por CNPJ. |
| Decidir com o time se o app do cidadão sai da demo. A revisão recomenda que sim, porque o público é o fiscal. | Testes da normalização (seção 6). |

**Pronto quando:** o BACK gera os mesmos 95 contratos que a fixture a partir das páginas brutas, e o mock do FRONT não tem mais nenhum contrato inventado.

### Etapa 2. Contratos e radar (ponto de integração 1)

| FRONT | BACK |
|---|---|
| Tela de nova ocorrência: foto, descrição, bairro e endereço. | `GET /api/contratos?categoria=` |
| Tela de confirmação: sugestão da IA com justificativa. O fiscal confirma ou troca o tipo e a prioridade. | `GET /api/radar` |
| Tela de contratos por empresa: valor, fim da vigência, dias para vencer, link do PNCP. O fiscal escolhe um. Caso "não encontrado no PNCP". | Cálculo de `dias_para_vencer` e `situacao` no fuso de Brasília. |
| Rascunho de notificação por template, com botão de copiar. | Validação de parâmetro: categoria fora da lista devolve 400 com `{ erro }`. |

**Integração 1:** o FRONT roda com `VITE_USE_MOCKS=false` só para contratos e radar. As ocorrências continuam no `localStorage`. Os dois conferem juntos que os JSONs batem com a seção 4.

### Etapa 3. Radar, IA e chamada ao vivo (ponto de integração 2)

| FRONT | BACK |
|---|---|
| Tela do radar: uma linha por tipo, com vigentes, vencendo em até 90 dias e próximo vencimento. | `POST /api/classificar`: chave da IA só no `.env`, timeout de 10 s, resposta validada (tipo e prioridade dentro da lista, justificativa com até 200 caracteres). Se falhar, classifica por regra e devolve `modo: "regra"`. |
| Cabeçalho com fonte, CNPJ, número de registros e data do recorte. Botão "Consultar PNCP agora". | Upload só de imagem, até 8 MB, processado em memória. A foto não é gravada. |
| Rodapé com as 3 limitações. Nada de "dado de exemplo" nas telas de contrato, porque o dado é real. | `GET /api/pncp/ao-vivo` com timeout de 15 s. |
| Mostrar `modo: "regra"` quando a IA falhar. | |

**Integração 2:** `VITE_USE_MOCKS=false` para tudo. O roteiro da seção 7 roda inteiro.

### Etapa 4. Demo e apresentação

| FRONT | BACK |
|---|---|
| Fotos da demo do time, sem rosto, placa nem EXIF. | Rodar a carga do PNCP antes e conferir que o cache está completo (2.723 registros). |
| Teste no celular e no notebook da apresentação. | Abrir no portal do PNCP os contratos que aparecem na demo e conferir vigência e empresa. |
| Gravar um vídeo da jornada como reserva. | Guardar o JSON da chamada ao vivo do dia, como reserva. |
| Slides do problema, da demo e do valor. | Slide de dados: fonte, recorte, números e uma limitação. |

**Os dois:** slide comercial, slide de transparência (IA × time), cronometrar o "antes" no portal do PNCP, e 2 ensaios cronometrados de 10 minutos.

---

## 6. Testes

### FRONT
- Rodar o roteiro da seção 7 como checklist, em mock e com o back ligado.
- Casos de erro que precisam aparecer bem na tela:
  - IA falhou (`modo: "regra"`).
  - Categoria sem contrato ("não encontrado no PNCP").
  - PNCP ao vivo falhou ("usando o cache de ...").
  - Back fora do ar (mensagem clara em vez de tela branca).
- Conferir que a tela não quebra na largura de um celular.

### BACK
Testes com `node --test`:
- **Categorização:** 30 a 50 objetos reais rotulados pelo time, com taxa de acerto. Incluir os falsos positivos já conhecidos:
  - "Aquisição de Rachão..." é material, não serviço de drenagem.
  - "Sonorização e iluminação" de eventos não é iluminação pública.
  - Roçada e calçadas da Secretaria de Educação não são via pública.
- **Datas:** `dias_para_vencer` de 2026-12-11 até 2027-01-20 dá 40. A `situacao` muda certo nos limites de 0 e 90 dias.
- **Agrupamento:** as duas grafias de KURCHAKI viram 1 empresa (CNPJ 10985639000127).
- **Link:** `83169623000110-2-000088/2026` vira `https://pncp.gov.br/app/contratos/83169623000110/2026/88`.
- **Privacidade:** nenhum registro com `tipoPessoa` diferente de `PJ` e nenhum campo `usuarioNome` na saída.
- **Falhas:** um PNCP falso que devolve 429 e 504 faz o cliente tentar de novo e depois usar o cache.
- **Formato:** as respostas da API têm todos os campos da seção 4, com os tipos certos.

---

## 7. Roteiro da demo (o que precisa funcionar ao vivo)

1. Abrir o app. O cabeçalho mostra PNCP, CNPJ 83169623000110, 2.723 contratos e o recorte de 11/12/2026.
2. Clicar em "Consultar PNCP agora". Aparece o total e o tempo, ou "usando o cache de 11/12/2026".
3. Registrar uma ocorrência: foto de boca de lobo ou drenagem danificada, descrição curta, bairro e endereço.
4. A IA sugere `drenagem`, a prioridade e uma justificativa. O fiscal confirma.
5. A tela lista os contratos vigentes de drenagem das 3 empresas. O fiscal escolhe um.
6. Abrir o link no PNCP, para provar que o dado é real.
7. Gerar o rascunho de notificação e copiar.
8. Registrar um poste apagado. Aparece "não encontrado no PNCP".
9. Abrir o radar. Drenagem tem 10 contratos vencendo até 11/03/2027, o primeiro em 20/01/2027.
10. Mostrar o rodapé com fonte, recorte e limitações.
