# Qualidade dos dados de contratos

Verificações feitas em 11/12/2026 sobre o recorte do PNCP de Joinville (2.723 contratos publicados em 2026). Os scripts e as contagens foram feitos com o Kiro (assistente de IA). **O time precisa conferir antes de apresentar.**

## 1. Os vencimentos da demo continuam valendo?

O radar mostra 14 contratos vencendo em até 90 dias. Um termo aditivo de prorrogação deixaria essa data errada. Então consultamos os termos de cada um na API do PNCP (`/api/pncp/v1/orgaos/{cnpj}/contratos/{ano}/{sequencial}/termos`).

| Resultado | Contratos |
|---|---|
| Sem nenhum termo | 10 |
| Com termo de apostilamento (reajuste de valor, sem mudar a vigência) | 4: nº 049/2026, 050/2026, 202/2026 e 226/2026 |
| Com prorrogação de vigência | 0 |

**Conclusão:** em 11/12/2026, nenhum dos 14 foi prorrogado. As datas do radar estão corretas. Antes da apresentação, abram no portal os links dos contratos que vão aparecer na tela, porque um aditivo pode ser publicado depois desta conferência.

## 2. A regra de palavras-chave acha os contratos certos?

A amostra está em [amostra-categorizacao.csv](amostra-categorizacao.csv). São 38 objetos de contrato distintos: todos os que a regra incluiu e todos os vigentes que têm palavra de manutenção urbana e a regra deixou de fora.

- A coluna `categoria_esperada` é **sugestão do Kiro** a partir do texto do objeto.
- A coluna `conferido_pelo_time` está vazia: alguém do time precisa preencher.
- O número só vale para o pitch depois dessa conferência.

### Falhas encontradas

A regra antiga deixou de fora contratos importantes:

| Contratos | Objeto | Valor | O que faltava |
|---|---|---|---|
| 6 | Manutenção corretiva em vias públicas pavimentadas com asfalto (6 lotes) | R$ 16,5 milhões | A regra só aceitava "manutenção **do** calçamento" |
| 2 | Manutenção **de** calçamento | R$ 1,07 milhão | Mesma causa |
| 13 | Placas de sinalização e sinalização indicativa | R$ 131 mil | Não havia categoria de sinalização |

### Com a regra corrigida

| Medida | Resultado |
|---|---|
| Objetos distintos na amostra | 38 |
| Rótulo da regra igual ao esperado | 37 (97%) |
| Objetos incluídos pela regra e corretos | 7 de 7 |
| Erro que sobrou | "Fornecimento e instalação de placas de sinalização" fica fora, porque começa com "Fornecimento" e cai como compra de material |

A base de contratos passa de 95 para **116 contratos vigentes**. Buraco e calçamento sobe de 36 para 44 contratos (R$ 28,5 milhões), e entra a sinalização, com 13 contratos.

### Onde está a correção

A regra corrigida e a base de 116 contratos estão na branch `front/lgpd-cidades-wip` (`scripts/gerar-fixture-pncp.ps1` e `client/src/api/mock/contratos_joinville_2026.json`). Elas ainda não estão na `main` porque o back precisa de dois ajustes antes:
1. Acrescentar `sinalizacao` em `server/dominio.js`.
2. Atualizar os números fixos de `server/test/contratos.test.js` (95 vira 116, 36 vira 44, e são 4 categorias com contrato em vez de 3).

Depois disso, juntam-se as duas mudanças e o front ganha a categoria `sinalizacao`.

## 3. Limitações que continuam

- Só entram contratos **publicados** no PNCP em 2026. Contratos de 2025 ainda vigentes não aparecem.
- O PNCP não informa a regional de cada contrato.
- As regras foram ajustadas com os dados de Joinville. Em outra cidade, elas podem achar menos contratos. Na Gestão, qualquer cidade pode ser carregada pelo CNPJ para conferir.
