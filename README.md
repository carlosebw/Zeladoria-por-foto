# Olho Vivo

Protótipo de hackathon (prova de conceito), time 11. Tema: "De dados públicos a um novo produto". O repositório ainda se chama Zeladoria-por-foto.

Duas áreas:
- **Olho Vivo Cidadão:** app no celular para registrar o problema e acompanhar o protocolo.
- **Olho Vivo Gestão:** sistema da secretaria de obras, com cara de ERP.

Um app para prefeituras que liga cada problema na rua ao contrato de manutenção que cobre aquele serviço, usando os contratos publicados no PNCP. O produto é genérico: cada prefeitura entra pelo seu CNPJ. O caso da demo é Joinville/SC.

Divisão do trabalho, etapas e regras de Git: [ETAPAS.md](ETAPAS.md).

## Problema

O fiscal de contrato de manutenção urbana da prefeitura recebe um problema na rua e precisa saber qual contrato e qual empresa cobrem aquele serviço, e quais contratos vencem logo, para notificar a empresa ou providenciar nova contratação. Hoje ele abre contrato por contrato.

## Quem usa

O fiscal de contrato de manutenção urbana da prefeitura (secretaria de obras e unidades regionais). É ele quem usa o produto para decidir, e é a prefeitura quem paga.

O cidadão aparece só como porta de entrada: ele envia a foto do problema pelo celular e acompanha o andamento pelo protocolo.

## O que o protótipo faz

São duas telas simples, ligadas ao mesmo back.

**Tela do cidadão (celular)**
1. O cidadão envia foto, descrição curta, bairro e endereço, e recebe um protocolo. Não informa nome, CPF nem contato.
2. Com o protocolo, consulta o status: recebida, em análise, encaminhada ou resolvida.

**Tela do fiscal (notebook)**
1. **Ocorrências:** lista por prioridade. A IA sugere o tipo de serviço e a prioridade, com uma justificativa. O fiscal confirma ou corrige.
2. **Contratos:** o sistema lista os contratos vigentes do PNCP para aquele tipo, agrupados por empresa (CNPJ), com valor, fim da vigência, dias para vencer e link da publicação. O fiscal escolhe o contrato. Se não houver nenhum, aparece "não encontrado no PNCP".
3. **Notificação:** o sistema gera um rascunho de notificação à empresa, a partir de um template escrito pelo time. A IA não escreve a notificação. O fiscal encaminha, e o cidadão vê o novo status.
4. **Radar:** tabela por tipo de serviço com os contratos vigentes e os que vencem em até 90 dias.

A decisão é sempre do fiscal. A IA só classifica e sugere.

Regra de prioridade:
- **Alta:** risco à segurança, alagamento ou via bloqueada.
- **Média:** dano que piora com o tempo.
- **Baixa:** problema estético.

## Por que Joinville no caso da demo

Comparamos os contratos publicados no PNCP de 01/01 a 11/12/2026 por 6 cidades de SC:

| Cidade | Contratos publicados | Manutenção urbana nos primeiros 500 |
|---|---|---|
| Blumenau | 3.032 | 2 |
| Joinville | 2.723 | 32 |
| Itajaí | 1.085 | não medido |
| Araranguá | 693 | não medido |
| Chapecó | 485 | não medido |
| Florianópolis | 446 | não medido |

Joinville não é a cidade com mais contratos, mas é a que tem mais contratos de manutenção urbana entre as que testamos.

## Caso da demo

- **Rede de drenagem ou boca de lobo danificada:** 57 contratos vigentes de "reparos em redes de drenagem, para as Unidades Regionais de Obras", de 3 empresas. 10 deles vencem até 11/03/2027, o primeiro em 20/01/2027.
- **Calçamento de via com lajota ou paralelepípedo** (categoria "buraco"): 36 contratos vigentes de 2 empresas. 4 vencem até 11/03/2027, o primeiro em 21/01/2027.
- **Poste apagado:** nenhum contrato de iluminação pública no recorte. O sistema mostra "não encontrado no PNCP".

## Fonte dos dados

- **Fonte:** PNCP, API de consulta de contratos, `https://pncp.gov.br/api/consulta/v1/contratos`. O filtro é a data de publicação.
- **Órgão da demo:** Município de Joinville, CNPJ 83169623000110, código IBGE 4209102.
- **Recorte:** contratos publicados de 01/01/2026 a 11/12/2026, baixados em 11/12/2026. São 2.723 registros em 6 páginas de 500.
- **Arquivo da demo:** `client/src/api/mock/contratos_joinville_2026.json`, com 95 contratos de serviço vigentes. Ele é gerado por `scripts/gerar-fixture-pncp.ps1`, que também registra o que foi descartado e por quê.
- **Link de cada contrato:** `https://pncp.gov.br/app/contratos/{cnpj}/{ano}/{sequencial}`, montado a partir de `numeroControlePNCP`.

Como usamos a API:
1. **Carga inicial:** `/v1/contratos` com `cnpjOrgao` e `tamanhoPagina=500`. Cada página leva de 25 a 45 s.
2. **Atualização:** `/v1/contratos/atualizacao`, a partir da data da última carga. Traz só o que mudou.
3. **Limite de chamadas:** o PNCP devolve 429 depois de poucas chamadas seguidas e às vezes 504. Por isso há pausa entre páginas, nova tentativa com espera crescente e cache local.
4. **Na demo:** a tela lê só o cache. Há uma única chamada ao vivo, pequena (`tamanhoPagina=10`), só para mostrar que a fonte responde.

## Limitações

- Só entram contratos publicados no PNCP no recorte. Contratos mais antigos, sobretudo os da Lei 8.666, podem não estar no PNCP. Prorrogações podem não aparecer.
- A relação entre o tipo de problema e o contrato é feita por palavras-chave no objeto do contrato, portanto é aproximada. Os casos da demo foram revisados à mão.
- O PNCP não informa a regional de cada contrato. O radar agrupa por tipo de serviço e empresa.
- Nem toda prefeitura publica seus contratos de manutenção no PNCP. Blumenau, por exemplo, tem muitos contratos, mas quase nenhum de manutenção urbana.

## Privacidade

- Fotos do time, sem rostos e sem placas, com os metadados EXIF (incluindo GPS) removidos.
- Fornecedores que não são pessoa jurídica e o campo `usuarioNome` do PNCP ficam de fora.
- O protótipo não coleta nome, CPF nem contato. A notificação sai com `[nome do fiscal]`.

## O que a IA fez e o que o time decidiu

- **Decisões do time:** público, tarefa, fonte, caso da demo, escopo, regra de prioridade, regras de categoria e correções manuais, texto da notificação e hipótese comercial.
- **IA no produto:** sugere tipo e prioridade a partir da foto e da descrição. Não escolhe o contrato e não escreve a notificação.
- **IA no desenvolvimento:** usamos o Kiro (assistente de IA) para gerar a spec da versão anterior, o esqueleto do front, a revisão deste plano, a comparação entre cidades e o script da fixture. O time conferiu as contagens.

## Hipótese comercial

- **Quem paga:** a prefeitura, por assinatura anual de um módulo vendido junto com o sistema de gestão municipal.
- **Pelo quê:** radar de vencimentos e ligação entre ocorrência, contrato e notificação.
- **Como testar:** mostrar o radar a 3 fiscais e contar quantos vencimentos eles não conheciam. Também cronometrar quanto tempo um fiscal leva para achar o contrato certo no portal do PNCP e comparar com o app.
- **Sucesso:** carta de intenção para um piloto de 30 dias, assinada por quem pode contratar (secretário ou diretor). A faixa de preço é validada no mesmo teste.

## Fora do escopo

App nativo, login, modo offline, multa e medição, licitações, IBGE, ligação entre bairro e regional, e seletor de várias cidades na demo. Para trocar de cidade basta trocar o CNPJ na configuração.

## Estado do repositório

| Pasta ou arquivo | Situação |
|---|---|
| `client/` | Front em React + Vite. As telas do Olho Vivo Cidadão e do Olho Vivo Gestão estão prontas no modo demonstração, com os contratos reais e as ocorrências de exemplo. Ver `client/MOCKS.md`. |
| `server/` | Back em Node + Express. Ainda não existe. |
| `scripts/gerar-fixture-pncp.ps1` | Gera o arquivo de contratos reais a partir do PNCP. |
| `.kiro/specs/` e `PROMPT.md` | Versão anterior (app do cidadão, Florianópolis e Araranguá). Não valem para o escopo atual. |
| `resumos/` | Registro das etapas. |

## Como rodar

Front:
```
cd client
npm install
npm run dev
```
O front abre em http://localhost:5173 e usa os mocks enquanto `VITE_USE_MOCKS` não for `false`.

Regerar o arquivo de contratos (baixa as 6 páginas do PNCP, cerca de 3 minutos):
```
powershell -ExecutionPolicy Bypass -File scripts\gerar-fixture-pncp.ps1
```

Back: ainda não existe. Quando existir, vai rodar em http://localhost:3001, porta para a qual o proxy do Vite já aponta.
