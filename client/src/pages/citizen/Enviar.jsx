import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/index.js';
import { UFS } from '../../constants.js';
import { categoriaNome, PrioridadeBadge } from '../../components/ui.jsx';

const MAX_DESC = 280;

// Função única de envio, pensada para a fase futura de fila offline (design.md, seção 11).
function enviarOcorrencia(dados) {
  return api.criarPrevia(dados);
}

export default function Enviar() {
  const [etapa, setEtapa] = useState('form'); // form | previa | sucesso
  const [uf, setUf] = useState('SC');
  const [municipios, setMunicipios] = useState([]);
  const [municipioIbge, setMunicipioIbge] = useState('');
  const [carregandoMun, setCarregandoMun] = useState(true);
  const [foto, setFoto] = useState(null);
  const [fotoLocal, setFotoLocal] = useState('');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [previa, setPrevia] = useState(null);
  const [protocolo, setProtocolo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const inputFoto = useRef(null);

  useEffect(() => {
    let ativo = true;
    setMunicipioIbge('');
    setCarregandoMun(true);
    api.listarMunicipios(uf)
      .then((lista) => ativo && setMunicipios(lista || []))
      .finally(() => ativo && setCarregandoMun(false));
    return () => { ativo = false; };
  }, [uf]);

  useEffect(() => {
    if (!foto) { setFotoLocal(''); return undefined; }
    const url = URL.createObjectURL(foto);
    setFotoLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const podeEnviar = foto && descricao.trim().length > 0 && municipioIbge && !enviando;

  async function aoEnviar(e) {
    e.preventDefault();
    setAviso('');
    setEnviando(true);
    try {
      const resp = await enviarOcorrencia({ foto, descricao: descricao.trim(), municipioIbge });
      if (resp.rejeitada) {
        setAviso(resp.aviso);
        setFoto(null);
      } else {
        setPrevia(resp);
        setEtapa('previa');
      }
    } catch (err) {
      setAviso(err.message || 'Não foi possível enviar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function aoConfirmar() {
    setEnviando(true);
    setAviso('');
    try {
      const { protocolo: p } = await api.confirmarPrevia(previa.previaId);
      setProtocolo(p);
      setEtapa('sucesso');
    } catch (err) {
      setAviso(err.message);
    } finally {
      setEnviando(false);
    }
  }

  function aoReenviar() {
    setPrevia(null);
    setFoto(null);
    setAviso('');
    setEtapa('form');
  }

  function novaOcorrencia() {
    setDescricao('');
    setProtocolo('');
    setCopiado(false);
    aoReenviar();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(protocolo);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  if (etapa === 'sucesso') {
    return (
      <section className="cartao centro">
        <h2>Ocorrência recebida</h2>
        <p>Guarde este número para acompanhar:</p>
        <p className="protocolo">{protocolo}</p>
        <button className="btn btn-grande" onClick={copiar}>{copiado ? 'Copiado!' : 'Copiar protocolo'}</button>
        <Link className="btn btn-grande btn-sec" to={`/consultar?protocolo=${protocolo}`}>Ver status</Link>
        <button className="btn btn-grande btn-sec" onClick={novaOcorrencia}>Enviar outra ocorrência</button>
      </section>
    );
  }

  if (etapa === 'previa') {
    return (
      <section className="cartao">
        <h2>Confira a foto</h2>
        <p className="dica">Rostos e placas são borrados automaticamente.</p>
        <img className="foto-previa" src={previa.fotoUrl} alt="Foto enviada, com rostos e placas borrados" />
        {previa.triagemPendente ? (
          <p className="aviso-info">Sua ocorrência será analisada manualmente pela prefeitura.</p>
        ) : (
          <div className="triagem-citizen">
            <p><strong>Tipo identificado:</strong> {categoriaNome(previa.triagem.categoria)}</p>
            <p><strong>Prioridade sugerida:</strong> <PrioridadeBadge valor={previa.triagem.prioridade} /></p>
            <p className="dica">{previa.triagem.justificativa}</p>
          </div>
        )}
        {aviso && <p className="aviso-erro" role="alert">{aviso}</p>}
        <button className="btn btn-grande" onClick={aoConfirmar} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Confirmar e enviar'}
        </button>
        <button className="btn btn-grande btn-sec" onClick={aoReenviar} disabled={enviando}>Enviar outra foto</button>
      </section>
    );
  }

  return (
    <form className="cartao" onSubmit={aoEnviar}>
      <h2>Informe o problema</h2>
      <p className="dica">Não pedimos nome, CPF nem telefone.</p>

      <label className="campo">
        Estado
        <select value={uf} onChange={(e) => setUf(e.target.value)}>
          {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </label>

      <label className="campo">
        Município
        <select value={municipioIbge} onChange={(e) => setMunicipioIbge(e.target.value)} required>
          <option value="">Selecione…</option>
          {municipios.map((m) => <option key={m.ibge} value={m.ibge}>{m.nome}</option>)}
        </select>
        {!carregandoMun && municipios.length === 0 && <span className="dica">Nenhum município disponível para este estado no modo de exemplo. Use SC.</span>}
      </label>

      <input
        ref={inputFoto}
        className="oculto"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => setFoto(e.target.files?.[0] || null)}
      />
      <button type="button" className="btn btn-grande btn-camera" onClick={() => inputFoto.current?.click()}>
        {foto ? 'Trocar foto' : 'Tirar foto'}
      </button>
      {fotoLocal && <img className="foto-previa" src={fotoLocal} alt="Foto escolhida" />}

      <label className="campo">
        Descrição curta
        <textarea
          rows={3}
          maxLength={MAX_DESC}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Ex.: poste apagado na rua principal"
          required
        />
        <span className="dica">{descricao.length}/{MAX_DESC}</span>
      </label>

      {aviso && <p className="aviso-erro" role="alert">{aviso}</p>}
      <button className="btn btn-grande" type="submit" disabled={!podeEnviar}>
        {enviando ? 'Analisando a foto…' : 'Enviar para análise'}
      </button>
    </form>
  );
}
