import { Router } from 'express';
import multer from 'multer';
import { CATEGORIAS, PRIORIDADES, STATUS } from '../dominio.js';
import { httpErro } from '../erros.js';
import { triar } from '../ia/index.js';
import { contratoExiste } from '../dados/contratos.js';
import { buscarPrefeitura } from '../dados/prefeituras.js';
import { dentroDoMunicipio } from '../dados/malhas.js';
import {
  registrarOcorrencia, buscarPorProtocolo, buscarPorId, listarOcorrencias, atualizarOcorrencia,
  protocoloFalso, proximoId,
} from '../dados/ocorrencias.js';
import { criarLimitador } from '../limite.js';

export const LIMITE_ENVIOS = { max: 5, janelaMs: 10 * 60 * 1000 };
const MSG_LIMITE = 'Muitos envios em pouco tempo. Tente de novo em alguns minutos.';

// Conta os envios por IP antes de ler o arquivo, para quem passou do limite não gastar
// upload nem IA. O IP só serve de chave em memória: não é gravado nem vai para o log.
function limitarEnvios(limitador) {
  return (req, res, next) => {
    const ip = req.ip || 'desconhecido';
    const espera = limitador.espera(ip);
    if (espera) {
      res.set('Retry-After', String(espera));
      return next(httpErro(429, MSG_LIMITE, 'limite_envios'));
    }
    limitador.registrar(ip);
    next();
  };
}

const MAX_FOTO = 8 * 1024 * 1024;
const LIMITES_TEXTO = { descricao: 280, bairro: 80, endereco: 200, consentimento_versao: 40, municipio_ibge: 7 };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FOTO, files: 1, fields: 12, fieldSize: 10 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype && file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(httpErro(400, 'A foto precisa ser uma imagem (JPEG, PNG ou WebP).')),
});

function receberFoto(req, res, next) {
  upload.single('foto')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(httpErro(413, 'A foto passa de 8 MB.'));
      if (err.code === 'LIMIT_UNEXPECTED_FILE') return next(httpErro(400, 'Envie uma única foto, no campo "foto".'));
      return next(httpErro(400, 'Envio inválido.'));
    }
    next(err);
  });
}

// O tipo declarado pelo navegador pode mentir. Confere os primeiros bytes.
function tipoReal(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function texto(body, campo, { obrigatorio = true } = {}) {
  const v = typeof body?.[campo] === 'string' ? body[campo].trim() : '';
  if (!v && obrigatorio) throw httpErro(400, `Informe ${campo}.`);
  if (v.length > LIMITES_TEXTO[campo]) throw httpErro(400, `${campo} passa de ${LIMITES_TEXTO[campo]} caracteres.`);
  return v;
}

// lat, lng e precisao_m são opcionais, mas vêm os três juntos. Sem nenhum: null.
function localizacao(body) {
  const campos = ['lat', 'lng', 'precisao_m'];
  const presentes = campos.filter((c) => typeof body?.[c] === 'string' && body[c].trim() !== '');
  if (presentes.length === 0) return null;
  if (presentes.length < campos.length) throw httpErro(400, 'Envie lat, lng e precisao_m juntos.');
  const [lat, lng, precisao] = campos.map((c) => Number(body[c]));
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw httpErro(400, 'lat inválida.');
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw httpErro(400, 'lng inválida.');
  if (!Number.isFinite(precisao) || precisao < 0) throw httpErro(400, 'precisao_m inválida.');
  return { lat, lng, precisao_m: precisao };
}

// Núcleo do POST /api/ocorrencias, em duas partes que o seed da demo também usa:
// - prepararEnvio: valida os campos, faz a triagem (IA ou regra) e recusa foto inválida com 422.
//   Não grava nada, então dá para repetir quando a triagem cair na regra.
// - gravarEnvio: procura duplicata e grava. Devolve { id, protocolo, confirmacao }.
// `body` tem os campos de texto do formulário (strings), como o multer entrega.
export async function processarEnvio(fotoBuffer, body) {
  return gravarEnvio(await prepararEnvio(fotoBuffer, body));
}

// `fotoBuffer` null = enviada sem foto: a triagem usa só a descrição e `foto` fica null.
export async function prepararEnvio(fotoBuffer, body) {
  const mimeType = fotoBuffer ? tipoReal(fotoBuffer) : null;
  if (fotoBuffer && !mimeType) throw httpErro(400, 'A foto precisa ser uma imagem (JPEG, PNG ou WebP).');
  // Todos os campos são conferidos antes de gastar uma chamada à IA.
  const prefeitura = buscarPrefeitura(texto(body, 'municipio_ibge'));
  if (!prefeitura) throw httpErro(400, 'Cidade não atendida. Escolha uma cidade da lista.', 'prefeitura_invalida');
  const descricaoOriginal = texto(body, 'descricao');
  const bairro = texto(body, 'bairro');
  const endereco = texto(body, 'endereco', { obrigatorio: false });
  const consentimentoVersao = texto(body, 'consentimento_versao');
  const local = localizacao(body);
  // Com localização, ela precisa cair dentro do município escolhido (malha do IBGE).
  if (local && (await dentroDoMunicipio(prefeitura.ibge, local)) === false) {
    throw httpErro(422, `Essa localização fica fora de ${prefeitura.nome}. Confira a cidade escolhida.`, 'fora_do_municipio');
  }

  const t = await triar({ fotoBuffer, mimeType, descricao: descricaoOriginal, prefeitura: prefeitura.nome });
  if (t.foto_valida === false) {
    throw httpErro(422, 'Esta foto não parece mostrar um problema na rua. Tire outra foto do local.', 'foto_invalida');
  }
  const ia = {
    tipo: t.tipo, prioridade: t.prioridade, justificativa: t.justificativa, modo: t.modo, confianca: t.confianca, resumo: t.resumo,
  };
  const foto = fotoBuffer ? `data:${mimeType};base64,${fotoBuffer.toString('base64')}` : null;
  // Só a versão sem dados pessoais é gravada; a descrição original não sai daqui.
  const descricao = t.descricao_anonimizada;
  return { municipioIbge: prefeitura.ibge, foto, descricao, bairro, endereco, localizacao: local, ia, consentimentoVersao };
}

export const gravarEnvio = (preparado) => registrarOcorrencia(preparado);

const CAMPOS_PATCH = ['tipo', 'prioridade', 'contrato_id', 'status_contrato', 'status'];

// `fixture` é o recorte da prefeitura ativa: o contrato escolhido precisa ser dela.
export function validarPatch(body, fixture) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpErro(400, 'Envie um objeto JSON.');
  const chaves = Object.keys(body);
  const extras = chaves.filter((k) => !CAMPOS_PATCH.includes(k));
  if (extras.length) throw httpErro(400, `Campo não permitido: ${extras.join(', ')}.`);
  if (!chaves.length) throw httpErro(400, 'Nada para atualizar.');

  const m = {};
  const lista = (campo, valores) => {
    if (!(campo in body)) return;
    if (!valores.includes(body[campo])) throw httpErro(400, `${campo} inválido. Use: ${valores.join(', ')}.`);
    m[campo] = body[campo];
  };
  lista('tipo', CATEGORIAS);
  lista('prioridade', PRIORIDADES);
  lista('status', STATUS);

  const temId = 'contrato_id' in body;
  const temSit = 'status_contrato' in body;
  if (temId && body.contrato_id !== null) {
    // Escolheu um contrato: status_contrato vira "encontrado".
    if (typeof body.contrato_id !== 'string' || !contratoExiste(fixture, body.contrato_id)) {
      throw httpErro(400, 'contrato_id não está no recorte do PNCP.');
    }
    if (temSit && body.status_contrato !== 'encontrado') {
      throw httpErro(400, 'Com contrato_id, status_contrato só pode ser "encontrado".');
    }
    m.contrato_id = body.contrato_id;
    m.status_contrato = 'encontrado';
  } else if (temSit) {
    const v = body.status_contrato;
    if (v === 'encontrado') throw httpErro(400, 'Para status_contrato "encontrado", informe contrato_id.');
    if (v !== 'nao_encontrado_no_pncp' && v !== null) {
      throw httpErro(400, 'status_contrato inválido. Use: encontrado, nao_encontrado_no_pncp ou null.');
    }
    // Marcou "sem contrato" (ou limpou): não fica contrato escolhido.
    m.contrato_id = null;
    m.status_contrato = v;
  } else if (temId) {
    // contrato_id: null sozinho desfaz a escolha.
    m.contrato_id = null;
    m.status_contrato = null;
  }
  return m;
}

function idDaRota(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw httpErro(404, 'Ocorrência não encontrada.');
  return id;
}

// `gestao` = login + prefeitura ativa (X-Prefeitura) + acesso do usuário a ela.
export function rotasOcorrencias({ gestao, limiteEnvios = LIMITE_ENVIOS }) {
  const r = Router();
  const envios = criarLimitador(limiteEnvios);

  // Tela do cidadão (anônima)
  r.post('/ocorrencias', limitarEnvios(envios), receberFoto, async (req, res) => {
    // Isca: o campo "site" fica escondido na tela, então só robô preenche.
    // Responde como se tivesse dado certo, sem gravar nada e sem chamar a IA.
    if (typeof req.body?.site === 'string' && req.body.site.trim()) {
      return res.status(201).json({ id: proximoId(), protocolo: protocoloFalso(), confirmacao: false });
    }
    const r = await processarEnvio(req.file ? req.file.buffer : null, req.body);
    res.status(r.confirmacao ? 200 : 201).json(r);
  });

  r.get('/protocolos/:protocolo', (req, res) => {
    const p = String(req.params.protocolo || '').trim().toUpperCase();
    const o = /^ZEL-[A-Z0-9]{8}$/.test(p) ? buscarPorProtocolo(p) : null;
    if (!o) throw httpErro(404, 'Protocolo não encontrado.');
    // Sem triagem, contrato, foto nem localização.
    res.json({
      protocolo: o.protocolo,
      status: o.status,
      criada_em: o.criada_em,
      atualizada_em: o.atualizada_em,
      historico: o.historico,
      confirmacoes: o.confirmacoes,
    });
  });

  // Tela do fiscal: só as ocorrências da prefeitura ativa.
  r.get('/ocorrencias', ...gestao, (req, res) => res.json(listarOcorrencias(req.prefeitura.ibge)));

  r.get('/ocorrencias/:id', ...gestao, (req, res) => {
    const o = buscarPorId(idDaRota(req), req.prefeitura.ibge);
    if (!o) throw httpErro(404, 'Ocorrência não encontrada.');
    res.json(o);
  });

  r.patch('/ocorrencias/:id', ...gestao, async (req, res) => {
    const id = idDaRota(req);
    const mudancas = validarPatch(req.body, req.fixture);
    res.json(await atualizarOcorrencia(id, mudancas, req.prefeitura.ibge));
  });

  return r;
}
