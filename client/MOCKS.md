# Modo demonstração do front

O front roda sem back. Tudo fica em `src/api/mock/`. Nenhuma tela importa o mock diretamente: as telas usam `api` de `src/api/index.js`, que escolhe entre `mock/mockApi.js` e `realApi.js`. As duas têm as mesmas funções e devolvem os JSONs da seção 4 do `ETAPAS.md`.

## Como alternar entre mock e back real
1. Copie `.env.example` para `.env`.
2. Mude para `VITE_USE_MOCKS=false`.
3. Suba o back em `http://localhost:3001` (o proxy do Vite já aponta para lá).

## O que é real e o que é exemplo

| Item | Situação no modo demonstração | Arquivo | No back real |
|---|---|---|---|
| Contratos | **Reais.** 95 contratos de serviço vigentes de Joinville, do PNCP, recorte de 11/12/2026 | `contratos_joinville_2026.json` (gerado por `scripts/gerar-fixture-pncp.ps1`) | `GET /api/contratos` e `GET /api/radar` |
| Metadados da fonte | **Reais**, do mesmo download | `contratos_joinville_2026.json` (`meta`) | `GET /api/meta` |
| Consulta ao vivo | **Real.** O navegador chama o PNCP direto (CORS liberado), com timeout de 15 s | `mockApi.js` (`consultarPncpAoVivo`) | `GET /api/pncp/ao-vivo` |
| MOCK-1 Classificação | Regras de palavras na descrição, com confiança fixa por regra. Aparece como "Sugestão automática (regra)" | `mockData.js` (`REGRAS_TRIAGEM`) | IA no back (`modo: "ia"`), com regra como reserva |
| MOCK-2 Fotos das ocorrências de exemplo | SVG "FOTO DE EXEMPLO" | `mockData.js` (`fotoExemplo`) | Foto enviada pelo cidadão |
| MOCK-3 Ocorrências | 7 de exemplo em Joinville, protocolos `ZEL-EXEMPLOn`, guardadas no `localStorage` (chave `olhovivo_mock_v1`) | `mockData.js` (`OCORRENCIAS_SEED`) | `data/ocorrencias.json` no back |

O mock guarda tudo no navegador. Por isso o celular e o notebook não compartilham ocorrências no modo demonstração: use duas abas do mesmo navegador e recarregue a Gestão (F5) para ver o envio chegar.

## Truques para testar
- Descrição com `boca de lobo`, `bueiro`, `poste`, `buraco`, `lajota`, `calçada`, `mato` ou `entulho`: escolhe o tipo.
- Palavras de risco (`risco`, `escola`, `alagando`, `acidente`, `idoso`…) sobem a prioridade para alta.
- Descrição sem nenhuma dessas palavras: tipo `outros`, confiança de 30% e etiqueta "revisar".
- `selfie`, `festa`, `comida`, `gato`, `cachorro` ou `churrasco`: a foto é recusada.
- Mesmo tipo, mesmo bairro (ou até 150 m pelo GPS) e ainda aberta nos últimos 7 dias: vira confirmação do protocolo que já existe.
- Para voltar ao estado inicial: botão "Reiniciar demonstração" no rodapé da Gestão.
- Login da Gestão (`/gestao/entrar`): no modo demonstração, o usuário `admin` entra com qualquer senha. Com o back, vale a senha criada por `npm run criar-admin` em `server/`.

## Teste automático
Dentro de `client/`, rode `npm run teste`. O script confere contratos, radar, criação, deduplicação, validações, mudança de status, a resposta pública do protocolo e a consulta ao vivo (precisa de internet).
