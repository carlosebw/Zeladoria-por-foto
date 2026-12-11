# Governança de dados e LGPD

Como o Olho Vivo trata dados pessoais segundo a Lei 13.709/2018 (LGPD), e o que o protótipo faz de verdade.

Este documento é um mapeamento do time para a demonstração, **não é parecer jurídico**. Antes de um piloto, a prefeitura (controladora) valida com o encarregado de dados e o jurídico dela.

A mesma lista aparece na Gestão, em "Privacidade e LGPD" (`client/src/lgpd.js`). Se mudar um, mude o outro.

## Papéis

| Papel | Quem | O que faz | Artigo |
|---|---|---|---|
| Controlador | Prefeitura | Decide a finalidade e responde pelo tratamento | art. 5º, VI |
| Operador | Empresa do Olho Vivo | Trata os dados em nome da prefeitura, segundo o contrato | art. 5º, VII, e art. 39 |
| Encarregado | Indicado pela prefeitura | Canal com o cidadão e com a ANPD | art. 41 |
| Titular | Cidadão que registra | Não informa nome nem contato. Pode ser identificado só pela foto ou pelo texto | art. 5º, V |

## Base legal

A base legal é a execução de políticas públicas pelo poder público (art. 7º, III, e art. 23): zeladoria e fiscalização de contratos.

**O consentimento não é a base legal.** A caixa marcada no envio registra que o cidadão viu o aviso de privacidade (com a versão do texto) e declara que a foto não mostra pessoas nem placas. Por isso o texto da caixa diz "Li o aviso de privacidade", e não "autorizo".

## Que dados entram

| Dado | Obrigatório? | Cuidado aplicado |
|---|---|---|
| Foto | Não | Redesenhada no celular antes do envio, o que apaga o EXIF (inclusive o GPS da câmera). O cidadão declara que não há pessoas nem placas. |
| Descrição | Sim | CPF, telefone, e-mail e placa viram `[... removido]` no celular. Nomes de pessoas não são detectáveis por regra: o aviso pede para não escrever. |
| Bairro e referência | Bairro sim | A referência também passa pela remoção de dados pessoais. |
| Localização | Não | Só quando o cidadão toca no botão. É guardada com 4 casas decimais (cerca de 11 m). |
| Áudio do ditado | Não existe | O navegador transforma a fala em texto. O áudio não é gravado nem enviado. |
| IP | Não gravado | O back usa o IP só na memória, para o limite de envios, e não grava em arquivo nem em log. |

Nada de nome, CPF, telefone, e-mail ou cadastro do cidadão.

## Controles: feito, parcial e futuro

| Princípio ou artigo | Controle | Onde | Estado |
|---|---|---|---|
| Necessidade (art. 6º, III) | O app não pede nome, CPF, telefone nem e-mail | Tela do cidadão | Feito |
| Necessidade e segurança (art. 6º, III e VII) | EXIF da foto apagado no celular | Tela do cidadão | Feito |
| Prevenção (art. 6º, VIII) | CPF, telefone, e-mail e placa removidos do texto | Tela do cidadão e mock. **Falta no back** | Parcial |
| Necessidade (art. 6º, III) | Localização opcional, com cerca de 11 m de precisão | Tela do cidadão | Feito |
| Necessidade (art. 6º, III) | Foto opcional: sem foto, entra com confiança menor | Tela do cidadão e mock. **Falta no back** | Parcial |
| Transparência (art. 6º, VI, e art. 9º) | Aviso de privacidade com finalidade, base legal, retenção e direitos | Página `/privacidade` | Feito |
| Livre acesso (art. 6º, IV) | A consulta por protocolo mostra só o andamento | Tela do cidadão e back | Feito |
| Término do tratamento (art. 15 e 16) | Foto, descrição, referência e localização eliminadas 90 dias depois da resolução | Mock. **Falta no back** | Parcial |
| Segurança (art. 46) | Login da Gestão (scrypt, token de 8 h), limite de tentativas e de envios | Back | Feito |
| Responsabilização (art. 6º, X, e art. 37) | Histórico que só recebe passos novos. Sugestão da IA separada da decisão do fiscal | Back e Gestão | Feito |
| Não discriminação (art. 6º, IX) | A fila ordena por gravidade, não por número de confirmações | Gestão | Feito |
| Necessidade (art. 6º, III) | Fornecedores pessoa física e `usuarioNome` fora da base de contratos | Script de dados | Feito |
| Prevenção (art. 6º, VIII) | Borrar rostos e placas automaticamente | Hoje: declaração do cidadão | Futuro |
| Direitos do titular (art. 18) | Pedido de exclusão pelo protocolo, na própria tela | Hoje: canal do encarregado | Futuro |
| Relatório de impacto (art. 38) | RIPD feito com a prefeitura antes do piloto | Documento | Futuro |
| Incidentes (art. 48) | Plano de resposta e comunicação à ANPD e aos titulares | Documento | Futuro |

## O que o documento de governança anterior prometia e o protótipo não faz

O documento "Governança da IA e dos dados" (canvas do time) cita controles que **não estão no protótipo**. Na apresentação, eles aparecem como trabalho futuro:

- Borrar rostos e placas automaticamente.
- Pseudonimização por CPF via Gov.br. Ela contradiz a regra do desafio de não ter dado pessoal na demo, e o produto hoje não precisa dela.
- Reconhecimento de nomes (NER) no áudio. O protótipo não guarda áudio: só o texto ditado.
- Modo offline, áudio gravado, mapa, Defesa Civil e várias secretarias.

Itens do documento que **estão** no protótipo:
- Agrupamento de relatos repetidos (unicidade).
- Campos mínimos antes de enviar (completude).
- Confiança da classificação, com "revisar" abaixo de 60% (acurácia).
- Histórico de status (linhagem).
- Ordem por gravidade (viés geográfico).

## Pedidos ao back para fechar os itens parciais

Detalhes na seção 4 do `ETAPAS.md`:
1. Aceitar `POST /api/ocorrencias` sem `foto`, com a confiança multiplicada por 0,7.
2. Remover CPF, telefone, e-mail e placa da descrição e da referência antes de gravar (a mesma regra de `mascararDadosPessoais` em `client/src/utils.js`).
3. Arredondar `lat` e `lng` para 4 casas decimais ao gravar.
4. Aplicar a retenção de 90 dias depois da resolução em `data/ocorrencias.json`.
