# Etapas e divisão do trabalho

Duas pessoas trabalham em paralelo:

- **FRONT:** telas em `client/` (React + Vite).
- **BACK:** dados do PNCP e API em `server/` (Node + Express).

As duas partes só se encontram pelo **formato de troca** (seção 4). Enquanto o back não estiver pronto, o front usa mocks com o mesmo formato. O escopo e o porquê de cada decisão estão no [README.md](README.md).

---

## 1. Antes de começar (os dois, uma vez)

1. Atualizar a `main` local:
   ```
   git switch main
   git pull
   ```
2. Fazer o `git pull` sempre trazer as mudanças do outro por baixo das suas, sem commit de merge. Se houver alteração ainda sem commit, ela é guardada e devolvida sozinha:
   ```
   git config --global pull.rebase true
   git config --global rebase.autoStash true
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
| Seção 4 deste arquivo (formato de troca) | Os dois | Só muda com os dois de acordo, em commit próprio. |
| `.kiro/specs/`, `PROMPT.md` | Ninguém | Versão anterior. Não usar como plano. |

Se precisar mudar algo que é do outro, peça para ele. Não edite.

---

## 3. Regras de Git (para o push não dar errado)

Os dois trabalham e dão push direto na `main`, sem PR. O que evita conflito é cada um mexer só na sua pasta (seção 2) e puxar antes de mandar.

### Ao começar a trabalhar
```
git switch main
git pull
```

### Durante
Faça commits pequenos e frequentes, com mensagem que diga o que mudou:
```
git add client/
git commit -m "Tela de contratos por empresa"
```
O BACK usa `git add server/ scripts/ data/`. Use `git add` só na sua pasta. Evite `git add .`, porque ele pode levar arquivos do outro, o `.env` ou o `node_modules`.

### Para mandar
1. Rode o projeto e confira que nada quebrou. Quem quebra a `main` trava o outro.
2. Puxe o que o outro mandou e mande o seu:
   ```
   git pull
   git push
   ```

Se o `git pull` parar com conflito:
- **Conflito em arquivo seu:** resolva, rode `git add <arquivo>` e `git rebase --continue`, depois `git push`.
- **Conflito em arquivo do outro:** rode `git rebase --abort` e chame o outro.

### Push rejeitado
A mensagem `! [rejected] ... (fetch first)` ou `non-fast-forward` quer dizer que o outro mandou algo antes de você. Rode `git pull` e `git push` de novo.

**Nunca use `git push --force`.** Ele apaga o que o outro mandou.

### Nunca vai para o Git
`.env`, `node_modules/`, `dist/`, `data/bruto/`, `data/ocorrencias.json` e fotos com rosto, placa ou EXIF. O `.gitignore` da raiz já cobre todos, menos as fotos.

### Ritmo
Mandem a cada tarefa pronta, sem esperar acumular. Quanto mais tempo sem push, maior o conflito.

---

## 4. Formato de troca (contrato da API)

O back serve em `http://localhost:3001`. O proxy do Vite já manda `/api` para lá.

**Duas telas, um back:** o cidadão envia a ocorrência pelo celular e o fiscal a recebe no notebook. Para os dois aparelhos verem os mesmos dados, as ocorrências ficam no back, no arquivo `data/ocorrencias.json`, sem banco de dados.

Enquanto o back não existe, o mock do front guarda as ocorrências no `localStorage`. Assim a demo já funciona com as duas telas em abas do mesmo navegador, e os contratos continuam sendo os reais.

**Valores fixos:**
- `categoria`: `iluminacao`, `buraco`, `drenagem`, `lixo`, `poda`, `calcada`, `outros`. "buraco" cobre a manutenção do calçamento de vias.
- `prioridade`: `alta`, `media`, `baixa`
- `status` da ocorrência: `recebida`, `em_analise`, `encaminhada`, `resolvida`
- `situacao` do contrato:
  - `vigente`: vence em mais de 90 dias.
  - `vence_90d`: vence em 0 a 90 dias.
  - `vencido`: já venceu.
- Datas: `AAAA-MM-DD`. Data e hora: ISO com fuso, por exemplo `2026-12-11T10:58:17-03:00`.
- `dias_para_vencer` é calculado pelo back no dia da chamada, no fuso de Brasília.
- Erro: status HTTP 4xx ou 5xx com corpo `{ "erro": "mensagem para a tela" }`. Alguns erros trazem também `"codigo"`, para a tela reagir sem depender do texto: `foto_invalida`, `fora_do_municipio`, `limite_envios`, `login_invalido`, `limite_login`, `nao_autenticado`, `prefeitura_invalida`, `sem_acesso_prefeitura`.

### Várias prefeituras
O produto atende várias prefeituras. Joinville é a primeira da demo. O cadastro fica em `server/config/prefeituras.json`, com `{ ibge, nome, uf, cnpj, fixture }`. `fixture` é o caminho do recorte do PNCP já baixado (a partir da raiz do repositório), ou `null` quando o recorte ainda não foi carregado. Hoje: Joinville (4209102, com recorte) e Blumenau (4202404, CNPJ 83108357000115, sem recorte).

**Prefeitura ativa:** `GET /api/meta` e todas as rotas da Gestão recebem o cabeçalho `X-Prefeitura: <código IBGE>`. Sem ele ou com prefeitura que não está no cadastro: 400 `{ "erro": "...", "codigo": "prefeitura_invalida" }`. Na Gestão, prefeitura fora da lista do usuário: 403 `{ "erro": "Seu usuário não tem acesso a esta prefeitura.", "codigo": "sem_acesso_prefeitura" }`.

**Recorte não carregado:** meta, contratos e radar respondem 200 com listas vazias e `"aviso": "Recorte do PNCP ainda não carregado para esta prefeitura."`. Com recorte, `aviso` vem `null`. A tela mostra o aviso no lugar das tabelas vazias.

### `GET /api/prefeituras` (livre)
A tela do cidadão usa para a pessoa escolher a cidade. Não traz CNPJ nem caminho de arquivo.
```json
[
  { "ibge": "4209102", "nome": "Joinville", "uf": "SC", "contratos_carregados": true },
  { "ibge": "4202404", "nome": "Blumenau", "uf": "SC", "contratos_carregados": false }
]
```

### Quem precisa de login
| Rota | Acesso |
|---|---|
| `POST /api/ocorrencias`, `GET /api/protocolos/:protocolo` | Cidadão, anônimo |
| `GET /api/prefeituras`, `GET /api/saude`, `POST /api/login` | Livre |
| `GET /api/meta` | Livre, com `X-Prefeitura` |
| `GET /api/ocorrencias`, `GET /api/ocorrencias/:id`, `PATCH /api/ocorrencias/:id`, `GET /api/contratos`, `GET /api/radar`, `GET /api/pncp/ao-vivo` | Gestão: exigem `Authorization: Bearer <token>` e `X-Prefeitura` |

### `POST /api/login` (tela da Gestão)
Recebe JSON:
```json
{ "usuario": "admin", "senha": "..." }
```
Devolve o token, que vale 8 horas, e as prefeituras que o usuário pode ver:
```json
{
  "token": "2Qm9...43 caracteres",
  "usuario": "admin",
  "expira_em": "2026-12-11T21:30:00-03:00",
  "prefeituras": [
    { "ibge": "4209102", "nome": "Joinville", "uf": "SC", "contratos_carregados": true },
    { "ibge": "4202404", "nome": "Blumenau", "uf": "SC", "contratos_carregados": false }
  ]
}
```
- Cada usuário de `data/usuarios.json` tem `prefeituras: [ibge]`. O `admin` recebe todas as do cadastro. Ao cadastrar uma prefeitura nova, rode `npm run criar-admin` de novo.
- Usuário sem nenhuma prefeitura cadastrada: 403 `sem_acesso_prefeitura`.
- Usuário ou senha errados: 401 `{ "erro": "Usuário ou senha inválidos.", "codigo": "login_invalido" }`.
- Campo faltando: 400.
- Depois de 5 tentativas erradas do mesmo IP em 15 minutos: 429 `{ "erro": "Muitas tentativas de login. Tente de novo em alguns minutos.", "codigo": "limite_login" }`, com o cabeçalho `Retry-After` em segundos. Enquanto durar, nem a senha certa entra.
- O token fica só na memória do back. Reiniciar o back derruba todas as sessões.
- O usuário `admin` é criado com `npm run criar-admin` (em `server/`), que lê `ADMIN_SENHA` do `server/.env`. A senha fica em `data/usuarios.json` só como hash scrypt com salt.

Rota da Gestão sem token, com token inválido ou vencido: 401 com o cabeçalho `WWW-Authenticate: Bearer` e
```json
{ "erro": "Faça login para acessar a Gestão.", "codigo": "nao_autenticado" }
```
A tela deve apagar o token guardado e voltar para o login.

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
  ],
  "ibge": "4209102",
  "uf": "SC",
  "contratos_carregados": true,
  "aviso": null
}
```
Prefeitura sem recorte: `janela`, `data_recorte`, `baixado_em` e `total_registros` vêm `null`, `contratos_carregados` vem `false` e `aviso` traz o texto de recorte não carregado.

### `GET /api/contratos?categoria=drenagem` (Gestão, exige login)
Devolve só os contratos vigentes da categoria, agrupados por CNPJ e ordenados pelo fim da vigência. `categoria` é opcional: sem ela (`GET /api/contratos`), devolve todas as categorias e `"categoria": null`. Uma categoria fora da lista devolve 400.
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
A resposta traz também `"aviso"`: `null` com recorte, ou o texto de recorte não carregado (aí `data_recorte` vem `null`, `total` 0 e `por_empresa` vazio).

Uma categoria sem contrato devolve `"total": 0` e `"por_empresa": []`. O front mostra "não encontrado no PNCP".

O mesmo CNPJ aparece com grafias diferentes no PNCP, como "KURCHAKI COMERCIO..." e "KURCHAKI COM...". O back agrupa pelo CNPJ e usa a grafia mais frequente, contada na fixture inteira, tanto no `nome` do grupo quanto no `empresa.nome` de cada contrato.

### `GET /api/radar` (Gestão, exige login)
Traz uma linha por categoria, inclusive as que têm zero contratos, e `"aviso": null`. Prefeitura sem recorte: `"linhas": []`, `data_recorte` `null` e o aviso.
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

### `GET /api/pncp/ao-vivo` (Gestão, exige login)
Faz uma chamada pequena ao PNCP (`pagina=1&tamanhoPagina=10`) com timeout de 15 s, usando o CNPJ da prefeitura ativa e a janela do recorte dela. Sem recorte, a janela vai de 1º de janeiro até hoje. Responde sempre 200: a falha vem no corpo, com `ok: false`.
```json
{ "ok": true, "total_registros": 2723, "ms": 700 }
```
```json
{ "ok": false, "erro": "PNCP não respondeu em 15 s. Usando o cache de 11/12/2026." }
```

### Ocorrência
```json
{
  "id": 1,
  "protocolo": "ZEL-7KQ2M9XA",
  "municipio_ibge": "4209102",
  "criada_em": "2026-12-11T14:30:00-03:00",
  "atualizada_em": "2026-12-11T14:30:00-03:00",
  "foto": "data:image/jpeg;base64,...",
  "descricao": "Boca de lobo entupida, água na pista",
  "bairro": "Centro",
  "endereco": "Rua ..., altura do nº ...",
  "localizacao": { "lat": -26.30441, "lng": -48.84612, "precisao_m": 12 },
  "status": "recebida",
  "ia": { "tipo": "drenagem", "prioridade": "alta", "justificativa": "Boca de lobo obstruída com risco de alagamento.", "modo": "ia", "confianca": 0.86, "resumo": "Boca de lobo obstruída com água na pista" },
  "tipo": null,
  "prioridade": null,
  "contrato_id": null,
  "status_contrato": null,
  "confirmacoes": 0,
  "historico": [{ "status": "recebida", "em": "2026-12-11T14:30:00-03:00" }],
  "consentimento": { "versao": "v1-2026-12-11", "em": "2026-12-11T14:30:00-03:00" }
}
```
- `municipio_ibge` é a prefeitura escolhida pelo cidadão. A Gestão só vê as ocorrências da prefeitura ativa: detalhe e PATCH de outra prefeitura devolvem 404, e o contrato escolhido precisa ser do recorte dela.
- `localizacao` é opcional (`null` quando o cidadão não usa o GPS).
- `ia.confianca` vai de 0 a 1. Abaixo de 0,6 a tela mostra "revisar".
- `ia.resumo` é um título objetivo de até 80 caracteres para o fiscal, sem dados pessoais. A lista de ocorrências da Gestão usa como título de cada linha. A IA o escreve; se ela passar de 80 caracteres, o back corta na última palavra inteira, com reticências. No modo `regra`, o resumo são os primeiros 80 caracteres da descrição do cidadão.
- `confirmacoes` conta quantas outras pessoas relataram o mesmo problema (ver `POST /api/ocorrencias`).
- `historico` só recebe novos passos. Cada mudança de `status` acrescenta `{ status, em }`, e nenhum passo é apagado.
- **Retenção de 90 dias:** ao subir e a cada hora, o back limpa as ocorrências resolvidas há mais de 90 dias: `foto` e `localizacao` viram `null`, `endereco` vira `""` e `descricao` vira `"[eliminado pela política de retenção]"`. Ficam tipo, bairro, datas, status e `ia`, para os indicadores. A ocorrência ganha `eliminado_em` (data e hora) e o histórico recebe `{ status, em, evento: "dados pessoais apagados (retenção de 90 dias)" }`. Igual ao mock do front.
- `consentimento` guarda a versão do aviso que o cidadão aceitou.
- `ia` guarda a sugestão original e nunca muda.
- `tipo` e `prioridade` guardam a decisão do fiscal. Ficam `null` até ele confirmar. Enquanto isso, as telas usam a sugestão da IA.
- `status_contrato` vale `null`, `encontrado` ou `nao_encontrado_no_pncp`.
- O protocolo é `ZEL-` mais 8 caracteres aleatórios, para ninguém adivinhar o dos outros.
- `foto` chega ao back já reduzida e sem EXIF. O front redesenha a imagem num canvas antes de enviar, o que apaga os metadados. Quando o cidadão envia sem foto, `foto` é `null` e a Gestão mostra "Enviada sem foto" no lugar da imagem.
- `descricao` é gravada já sem dados pessoais: nomes de pessoas, telefones, e-mails, CPF, placas de veículo e números de casa viram `[removido]`. A IA devolve essa versão no campo `descricao_anonimizada` da mesma chamada, e o back passa por cima uma limpeza por expressão regular (telefone, e-mail, CPF, placa Mercosul e antiga). No modo `regra` vale só a expressão regular. A descrição original nunca é gravada.

`modo` vale `"regra"` quando a IA falhou ou não há chave. Nesse caso o back classificou por palavras da descrição, e a tela do fiscal mostra isso.

### `POST /api/ocorrencias` (tela do cidadão)
Recebe `multipart/form-data` com:
- `foto`: imagem de até 8 MB, opcional. Sem foto, a triagem usa só a descrição (IA só com texto, ou regra), `ia.confianca` fica no máximo em 0,55 para a ocorrência cair em "revisar" e a justificativa termina com "Registro sem foto: classificado só pelo texto."
- `descricao`: até 280 caracteres.
- `bairro`: obrigatório.
- `endereco`: ponto de referência, opcional.
- `consentimento_versao`: obrigatório.
- `municipio_ibge`: obrigatório, de uma prefeitura de `GET /api/prefeituras`. Fora da lista: 400 `prefeitura_invalida`.
- `lat`, `lng` e `precisao_m`: opcionais, todos juntos. Quando vêm, o ponto precisa cair dentro do município, conferido pela malha do IBGE (`https://servicodados.ibge.gov.br/api/v3/malhas/municipios/{ibge}?formato=application/vnd.geo+json`). A malha é baixada uma vez e fica em `server/data/malhas/{ibge}.json` (as de Joinville e Blumenau já estão no repositório). Fora do limite: 422 `{ "erro": "Essa localização fica fora de {cidade}. Confira a cidade escolhida.", "codigo": "fora_do_municipio" }`. Se a malha não puder ser baixada, o envio passa sem a conferência.

Campo obrigatório faltando devolve 400. Foto que não mostra um problema na rua devolve 422 com `{ "erro": "...", "codigo": "foto_invalida" }`.

Anti-spam, sem coletar dado do cidadão:
- **Limite:** 5 envios por IP a cada 10 minutos, contando qualquer tentativa (inclusive as recusadas). Acima disso: 429 `{ "erro": "Muitos envios em pouco tempo. Tente de novo em alguns minutos.", "codigo": "limite_envios" }`, com `Retry-After`. O IP só fica na memória do back para a contagem: não vai para arquivo nem para log.
- **Isca:** o formulário tem um campo `site` escondido. Pessoa não vê e não preenche. Se ele chegar preenchido, o back responde 201 com um protocolo falso e não grava nada.
- **Proxy do Vite:** o back só enxerga o IP de cada celular se o proxy mandar o `X-Forwarded-For` (`xfwd: true` no `vite.config.js`). Sem isso, todos os envios parecem vir do mesmo IP e somam no mesmo limite.

O back classifica e procura se o mesmo problema já está registrado: mesmo município, mesmo tipo (exceto `outros`), ainda aberto, criado nos últimos 7 dias, e mesmo bairro (sem acento e sem diferenciar maiúsculas) ou a até 150 m quando os dois têm localização.
- **Se achar:** soma 1 em `confirmacoes` do registro que já existe, não grava a foto nova (a não ser que o registro tenha chegado sem foto: aí a foto da confirmação o completa) e devolve o protocolo dele com `"confirmacao": true`.
- **Se não achar:** grava a ocorrência nova e devolve:
```json
{ "id": 1, "protocolo": "ZEL-7KQ2M9XA", "confirmacao": false }
```

### `GET /api/protocolos/:protocolo` (tela do cidadão)
Devolve só o que o cidadão precisa ver: sem triagem, contrato, foto nem localização. A busca não diferencia maiúsculas. Protocolo inexistente devolve 404.
```json
{
  "protocolo": "ZEL-7KQ2M9XA",
  "status": "encaminhada",
  "criada_em": "2026-12-11T14:30:00-03:00",
  "atualizada_em": "2026-12-11T14:40:00-03:00",
  "historico": [
    { "status": "recebida", "em": "2026-12-11T14:30:00-03:00" },
    { "status": "encaminhada", "em": "2026-12-11T14:40:00-03:00" }
  ],
  "confirmacoes": 2
}
```

### `GET /api/ocorrencias` (tela do fiscal, exige login)
Lista de ocorrências no formato acima, ordenada por prioridade (alta, média, baixa) e, dentro de cada uma, da mais antiga para a mais nova. A ordenação usa a prioridade do fiscal ou, se ela ainda for `null`, a da IA.

### `GET /api/ocorrencias/:id` (tela do fiscal, exige login)
Devolve uma ocorrência no formato acima. Id inexistente devolve 404.

### `PATCH /api/ocorrencias/:id` (tela do fiscal, exige login)
Todos os campos são opcionais. Valores fora das listas devolvem 400. A resposta é a ocorrência atualizada.
```json
{ "tipo": "drenagem", "prioridade": "alta", "contrato_id": "83169623000110-2-000088/2026", "status_contrato": "encontrado", "status": "encaminhada" }
```

---

## 5. Etapas

Combinem o horário de fim de cada etapa. No fim de cada uma, os dois já devem ter dado push de tudo na `main`.

**Estado em 11/12/2026:**
- **FRONT:** etapas 0 a 3 prontas no modo demonstração (Olho Vivo Cidadão e Olho Vivo Gestão, `npm run teste` passando). Falta a integração com o back e a etapa 4.
- **BACK:** em andamento.

### Etapa 0. Base

| FRONT | BACK |
|---|---|
| Rodar o front atual e ler a seção 4. | Criar `server/` com Express na porta 3001, `.env.example` (`PORT`, `PNCP_CNPJ`, `IA_PROVEDOR`, `IA_API_KEY`, `IA_MODELO`) e `GET /api/saude`. |
| Criar no mock as funções do formato de troca: `obterMeta`, `listarContratos({ categoria })`, `obterRadar`, `consultarPncpAoVivo`, `criarOcorrencia`, `consultarProtocolo`, `listarOcorrencias`, `obterOcorrencia`, `atualizarOcorrencia`. Os contratos vêm de `contratos_joinville_2026.json`, e as ocorrências ficam no `localStorage`. Todas devolvem exatamente os JSONs da seção 4. | `GET /api/meta` lendo a fixture. |

**Pronto quando:** o front chama as funções novas do mock e recebe os JSONs da seção 4, e `curl http://localhost:3001/api/meta` responde.

### Etapa 1. Dados

| FRONT | BACK |
|---|---|
| Tirar o contrato inventado do mock (`MOCK-3`, a licitação de exemplo de Araranguá). Atualizar `client/MOCKS.md`. | Carga do PNCP em Node (`server/pncp/`), seguindo `scripts/gerar-fixture-pncp.ps1`: pausa de 4 s entre páginas, nova tentativa em 429 e 504, páginas brutas em `data/bruto/`. |
| Adicionar `drenagem` às categorias e às regras da triagem do mock (boca de lobo, bueiro, alagamento, drenagem). | Normalização com as mesmas regras do script: categoria, natureza, descarte de quem não é pessoa jurídica e das correções manuais, link, agrupamento por CNPJ. |
| Tirar a tela de senha do painel. Login está fora do escopo da demo. | Testes da normalização (seção 6). |

**Pronto quando:** o BACK gera os mesmos 95 contratos que a fixture a partir das páginas brutas, e o mock do FRONT não tem mais nenhum contrato inventado.

### Etapa 2. As duas telas funcionando (ponto de integração 1)

Simples e funcional. Não precisa ser bonito.

| FRONT | BACK |
|---|---|
| **Tela do cidadão (celular):** Joinville fixo, sem seletor de UF e município. Foto, descrição, bairro e endereço. Mostra o protocolo. Reaproveitar a tela atual, tirando o seletor e a prévia de "foto borrada". | `POST /api/ocorrencias` e `GET /api/protocolos/:protocolo`, gravando em `data/ocorrencias.json`. Por enquanto, classificação só por regra (palavras da descrição). |
| **Consulta de protocolo (celular):** o cidadão digita o protocolo e vê o status. | `GET /api/ocorrencias`, `GET /api/ocorrencias/:id` e `PATCH /api/ocorrencias/:id`, com validação dos valores. |
| **Tela do fiscal, lista:** ocorrências por prioridade. | `GET /api/contratos?categoria=` com `dias_para_vencer` e `situacao` no fuso de Brasília. Categoria fora da lista devolve 400. |
| **Tela do fiscal, detalhe:** foto, sugestão da IA com justificativa, e o fiscal confirma ou troca o tipo e a prioridade. Depois, os contratos vigentes por empresa (valor, fim da vigência, dias para vencer, link do PNCP), e o fiscal escolhe um. Se não houver contrato, aparece "não encontrado no PNCP". Por fim, o rascunho de notificação com botão de copiar e o botão "Encaminhar", que muda o status. | |

**Integração 1:** o FRONT roda com `VITE_USE_MOCKS=false`. O celular envia, a ocorrência aparece no notebook, o fiscal encaminha, e o celular vê o status "Encaminhada". O celular acessa o front pelo endereço "Network" do `npm run dev -- --host`, na mesma rede Wi-Fi.

### Etapa 3. Radar, IA e chamada ao vivo (ponto de integração 2)

| FRONT | BACK |
|---|---|
| **Radar (tela do fiscal):** uma linha por tipo, com vigentes, vencendo em até 90 dias e próximo vencimento. | `GET /api/radar` |
| Cabeçalho do fiscal com fonte, CNPJ, número de registros e data do recorte. Botão "Consultar PNCP agora". | IA real na classificação do `POST /api/ocorrencias`: chave só no `.env`, timeout de 10 s, resposta validada (tipo e prioridade dentro da lista, justificativa com até 200 caracteres). Se falhar, classifica por regra e grava `modo: "regra"`. |
| Rodapé com as 3 limitações. Nada de "dado de exemplo" nas telas de contrato, porque o dado é real. | Upload só de imagem, até 8 MB. |
| Mostrar `modo: "regra"` quando a IA falhar. | `GET /api/pncp/ao-vivo` com timeout de 15 s. |

**Integração 2:** o roteiro da seção 7 roda inteiro, com celular e notebook.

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
- Rodar o roteiro da seção 7 como checklist, em mock (duas abas) e com o back ligado (celular e notebook).
- Conferir que o status mudado pelo fiscal aparece na consulta do cidadão.
- Casos de erro que precisam aparecer bem na tela:
  - Protocolo inexistente.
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
- **Ocorrências:** o `POST` cria a ocorrência e gera um protocolo único. O `PATCH` recusa valores fora das listas. A consulta por protocolo não devolve a triagem nem a foto.
- **Formato:** as respostas da API têm todos os campos da seção 4, com os tipos certos.

---

## 7. Roteiro da demo (o que precisa funcionar ao vivo)

1. **Notebook, tela do fiscal:** o cabeçalho mostra PNCP, CNPJ 83169623000110, 2.723 contratos e o recorte de 11/12/2026.
2. Clicar em "Consultar PNCP agora". Aparece o total e o tempo, ou "usando o cache de 11/12/2026".
3. **Celular, tela do cidadão:** foto de boca de lobo ou drenagem danificada, descrição curta, bairro e endereço. Aparece o protocolo.
4. **Notebook:** a ocorrência aparece no topo da lista, com a sugestão `drenagem`, a prioridade e a justificativa. O fiscal confirma.
5. A tela lista os contratos vigentes de drenagem das 3 empresas. O fiscal escolhe um.
6. Abrir o link no PNCP, para provar que o dado é real.
7. Gerar o rascunho de notificação, copiar e clicar em "Encaminhar".
8. **Celular:** consultar o protocolo. O status é "Encaminhada".
9. **Celular:** enviar um poste apagado. No notebook aparece "não encontrado no PNCP".
10. **Notebook:** abrir o radar. Drenagem tem 10 contratos vencendo até 11/03/2027, o primeiro em 20/01/2027.
11. Mostrar o rodapé com fonte, recorte e limitações.

**Plano B:** se o back ou o Wi-Fi falharem, rodar o front em mock com as duas telas em abas do mesmo navegador. As ocorrências ficam no `localStorage`, e os contratos continuam sendo os reais da fixture.
