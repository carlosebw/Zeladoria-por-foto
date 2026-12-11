// Textos da notificação escritos pelo time (a IA não escreve a notificação).
import { CATEGORIAS, PRIORIDADES } from '../../constants.js';
import { lerPrefeituraAtiva } from '../../api/sessao.js';

// Nome da prefeitura ativa da Gestão (a notificação sai em nome dela).
const prefeitura = () => `Prefeitura de ${lerPrefeituraAtiva()?.nome || ''}`.trim();
import { fmtCnpj, fmtData, fmtDataHora } from '../../utils.js';

function localDaOcorrencia(o) {
  const partes = [`bairro ${o.bairro}`];
  if (o.endereco) partes.push(`referência: ${o.endereco}`);
  if (o.localizacao) partes.push(`coordenadas ${o.localizacao.lat}, ${o.localizacao.lng}`);
  return partes.join(', ');
}

export function rascunhoParaEmpresa(o, tipo, prioridade, contrato) {
  return [
    `Assunto: Notificação de ocorrência ${o.protocolo} – Contrato nº ${contrato.numero}`,
    '',
    `À ${contrato.empresa.nome} (CNPJ ${fmtCnpj(contrato.empresa.cnpj)}),`,
    '',
    `A ${prefeitura()} registrou a ocorrência ${o.protocolo}, do tipo ${CATEGORIAS[tipo]}, com prioridade ${PRIORIDADES[prioridade].toLowerCase()}, no ${localDaOcorrencia(o)}, em ${fmtDataHora(o.criada_em)}.`,
    '',
    `Descrição do registro: "${o.descricao}"`,
    '',
    `O serviço é coberto pelo contrato nº ${contrato.numero} (PNCP ${contrato.id_pncp}), com vigência até ${fmtData(contrato.vigencia_fim)}. Solicitamos as providências no prazo previsto no contrato e a confirmação do atendimento.`,
    '',
    `Publicação do contrato no PNCP: ${contrato.link}`,
    '',
    'Atenciosamente,',
    '[nome do fiscal]',
    'Fiscal de contrato – Secretaria de obras',
    prefeitura(),
  ].join('\n');
}

export function rascunhoSemContrato(o, tipo, prioridade, dataRecorte) {
  return [
    `Assunto: Ocorrência ${o.protocolo} sem contrato vigente no PNCP – ${CATEGORIAS[tipo]}`,
    '',
    'Memorando interno',
    '',
    `A ocorrência ${o.protocolo}, do tipo ${CATEGORIAS[tipo]}, com prioridade ${PRIORIDADES[prioridade].toLowerCase()}, no ${localDaOcorrencia(o)}, registrada em ${fmtDataHora(o.criada_em)}, não tem contrato vigente correspondente entre os contratos publicados no PNCP até ${fmtData(dataRecorte)}.`,
    '',
    'Solicito verificar se existe contrato anterior a esse recorte ou providenciar a contratação do serviço.',
    '',
    '[nome do fiscal]',
    'Fiscal de contrato – Secretaria de obras',
    prefeitura(),
  ].join('\n');
}
