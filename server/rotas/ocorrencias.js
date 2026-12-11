import { Router } from 'express';
import multer from 'multer';
import { CATEGORIAS, PRIORIDADES, STATUS } from '../dominio.js';
import { httpErro } from '../erros.js';
import { triar } from '../ia/index.js';
import { contratoExiste } from '../dados/contratos.js';
import {
  criarOcorrencia, buscarPorProtocolo, buscarPorId, listarOcorrencias, atualizarOcorrencia,
} from '../dados/ocorrencias.js';

const MAX_FOTO = 8 * 1024 * 1024;
const LIMITES_TEXTO = { descricao: 280, bairro: 80, endereco: 200 };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FOTO, files: 1, fields: 10, fieldSize: 10 * 1024 },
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

function texto(body, campo) {
  const v = typeof body?.[campo] === 'string' ? body[campo].trim() : '';
  if (!v) throw httpErro(400, `Informe ${campo}.`);
  if (v.length > LIMITES_TEXTO[campo]) throw httpErro(400, `${campo} passa de ${LIMITES_TEXTO[campo]} caracteres.`);
  return v;
}

const CAMPOS_PATCH = ['tipo', 'prioridade', 'contrato_id', 'status_contrato', 'status'];

function validarPatch(body) {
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
    if (typeof body.contrato_id !== 'string' || !contratoExiste(body.contrato_id)) {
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

export function rotasOcorrencias() {
  const r = Router();

  // Tela do cidadão
  r.post('/ocorrencias', receberFoto, async (req, res) => {
    if (!req.file) throw httpErro(400, 'Envie a foto no campo "foto".');
    const mimeType = tipoReal(req.file.buffer);
    if (!mimeType) throw httpErro(400, 'A foto precisa ser uma imagem (JPEG, PNG ou WebP).');
    const descricao = texto(req.body, 'descricao');
    const bairro = texto(req.body, 'bairro');
    const endereco = texto(req.body, 'endereco');

    const ia = await triar({ fotoBuffer: req.file.buffer, mimeType, descricao });
    const foto = `data:${mimeType};base64,${req.file.buffer.toString('base64')}`;
    const criada = await criarOcorrencia({ foto, descricao, bairro, endereco, ia });
    res.status(201).json(criada);
  });

  r.get('/protocolos/:protocolo', (req, res) => {
    const p = String(req.params.protocolo || '').trim().toUpperCase();
    const o = /^ZEL-[A-Z0-9]{8}$/.test(p) ? buscarPorProtocolo(p) : null;
    if (!o) throw httpErro(404, 'Protocolo não encontrado.');
    res.json({ protocolo: o.protocolo, status: o.status, atualizada_em: o.atualizada_em });
  });

  // Tela do fiscal
  r.get('/ocorrencias', (req, res) => res.json(listarOcorrencias()));

  r.get('/ocorrencias/:id', (req, res) => {
    const o = buscarPorId(idDaRota(req));
    if (!o) throw httpErro(404, 'Ocorrência não encontrada.');
    res.json(o);
  });

  r.patch('/ocorrencias/:id', async (req, res) => {
    const id = idDaRota(req);
    const mudancas = validarPatch(req.body);
    res.json(await atualizarOcorrencia(id, mudancas));
  });

  return r;
}
