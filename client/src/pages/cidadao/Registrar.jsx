import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/index.js';
import { CONSENTIMENTO_TEXTO, CONSENTIMENTO_VERSAO } from '../../constants.js';
import { Erro, Icone } from '../../components/ui.jsx';
import { copiarTexto, prepararFoto } from '../../utils.js';

const LIMITE = 280;
const Reconhecimento = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function Registrar() {
  const [foto, setFoto] = useState(null); // { blob, dataUrl }
  const [descricao, setDescricao] = useState('');
  const [bairro, setBairro] = useState('');
  const [endereco, setEndereco] = useState('');
  const [local, setLocal] = useState({ estado: 'nenhum' }); // nenhum | buscando | ok | erro
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState(null);
  const [ouvindo, setOuvindo] = useState(false);
  const [site, setSite] = useState(''); // isca anti-spam: pessoa não vê nem preenche
  const inputFoto = useRef(null);
  const reconhecimento = useRef(null);

  useEffect(() => () => reconhecimento.current?.abort?.(), []);

  async function aoEscolherFoto(e) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setErro('');
    try {
      setFoto(await prepararFoto(arquivo, 800));
    } catch (err) {
      setErro(err.message);
    }
  }

  function pegarLocalizacao() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocal({ estado: 'erro', msg: 'A localização só funciona em endereço seguro (https ou localhost). Informe o bairro.' });
      return;
    }
    setLocal({ estado: 'buscando' });
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setLocal({
          estado: 'ok',
          valor: {
            lat: Number(p.coords.latitude.toFixed(5)),
            lng: Number(p.coords.longitude.toFixed(5)),
            precisao_m: Math.round(p.coords.accuracy),
          },
        }),
      () => setLocal({ estado: 'erro', msg: 'Não foi possível pegar a localização. Informe o bairro.' }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function ditar() {
    if (ouvindo) {
      reconhecimento.current?.stop();
      return;
    }
    const r = new Reconhecimento();
    r.lang = 'pt-BR';
    r.interimResults = false;
    r.onresult = (ev) => {
      const texto = Array.from(ev.results).map((x) => x[0].transcript).join(' ');
      setDescricao((d) => `${d ? `${d} ` : ''}${texto}`.slice(0, LIMITE));
    };
    r.onend = () => setOuvindo(false);
    r.onerror = () => setOuvindo(false);
    reconhecimento.current = r;
    setOuvindo(true);
    r.start();
  }

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    if (!foto) return setErro('Tire ou escolha uma foto do problema.');
    if (!descricao.trim()) return setErro('Descreva o problema em poucas palavras.');
    if (!bairro.trim()) return setErro('Informe o bairro.');
    if (!aceite) return setErro('Confirme o aviso sobre a foto.');
    setEnviando(true);
    try {
      const r = await api.criarOcorrencia({
        foto,
        descricao,
        bairro,
        endereco,
        localizacao: local.estado === 'ok' ? local.valor : null,
        consentimentoVersao: CONSENTIMENTO_VERSAO,
        site,
      });
      setResultado(r);
    } catch (err) {
      // 429 limite_envios e 422 foto_invalida: a mensagem do back já explica o que fazer.
      // O formulário fica preenchido para a pessoa tentar de novo depois.
      if (err.codigo === 'limite_envios') setErro(err.message || 'Muitos envios em pouco tempo. Tente de novo em alguns minutos.');
      else setErro(err.message || 'Não foi possível enviar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  function recomecar() {
    setFoto(null);
    setDescricao('');
    setBairro('');
    setEndereco('');
    setLocal({ estado: 'nenhum' });
    setAceite(false);
    setResultado(null);
    setErro('');
  }

  if (resultado) return <Confirmacao resultado={resultado} aoNovo={recomecar} />;

  const podeDitar = Boolean(Reconhecimento) && window.isSecureContext;

  return (
    <form className="form-cidadao" onSubmit={enviar} noValidate>
      <h1>Registrar problema</h1>

      <input
        ref={inputFoto}
        type="file"
        accept="image/*"
        capture="environment"
        className="oculto"
        onChange={aoEscolherFoto}
      />
      {foto ? (
        <div className="foto-previa">
          <img src={foto.dataUrl} alt="Foto do problema" />
          <button type="button" className="btn btn-secundario" onClick={() => inputFoto.current?.click()}>
            Trocar foto
          </button>
          <p className="dica">Os metadados da foto (incluindo GPS) já foram removidos.</p>
        </div>
      ) : (
        <button type="button" className="btn-foto" onClick={() => inputFoto.current?.click()}>
          <Icone nome="camera" tamanho={36} />
          <strong>Tirar foto</strong>
          <span>Mostre só o problema, sem pessoas nem placas</span>
        </button>
      )}

      <label className="campo">
        <span className="campo-rotulo">O que está acontecendo?</span>
        <div className="campo-com-acao">
          <textarea
            rows={3}
            maxLength={LIMITE}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: boca de lobo entupida, água invadindo a calçada"
          />
          {podeDitar && (
            <button
              type="button"
              className={`btn-icone ${ouvindo ? 'ativo' : ''}`}
              onClick={ditar}
              aria-label={ouvindo ? 'Parar de ditar' : 'Ditar a descrição'}
              title={ouvindo ? 'Parar de ditar' : 'Ditar a descrição'}
            >
              <Icone nome="microfone" />
            </button>
          )}
        </div>
        <span className="dica">
          {ouvindo ? 'Ouvindo… fale a descrição. O áudio não é gravado. ' : ''}
          {descricao.length}/{LIMITE}
        </span>
      </label>

      <label className="campo">
        <span className="campo-rotulo">Bairro</span>
        <input value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Ex.: Iririú" />
      </label>

      <label className="campo">
        <span className="campo-rotulo">Ponto de referência (opcional)</span>
        <input value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Ex.: em frente ao ponto de ônibus" />
      </label>

      <div className="campo">
        <span className="campo-rotulo">Localização (opcional)</span>
        {local.estado === 'ok' ? (
          <p className="aviso aviso-ok">
            <Icone nome="pin" tamanho={18} /> Localização registrada (precisão de {local.valor.precisao_m} m).
          </p>
        ) : (
          <button type="button" className="btn btn-secundario" onClick={pegarLocalizacao} disabled={local.estado === 'buscando'}>
            <Icone nome="pin" tamanho={18} /> {local.estado === 'buscando' ? 'Buscando…' : 'Usar minha localização'}
          </button>
        )}
        {local.estado === 'erro' && <span className="dica">{local.msg}</span>}
      </div>

      {/* Isca anti-spam: fora da tela, fora do Tab e escondida do leitor de tela. Só robô preenche. */}
      <div className="isca" aria-hidden="true">
        <label>
          Site
          <input name="site" type="text" tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} />
        </label>
      </div>

      <label className="aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <span>{CONSENTIMENTO_TEXTO}</span>
      </label>

      <Erro texto={erro} />

      <button className="btn btn-primario btn-grande btn-bloco" disabled={enviando}>
        {enviando ? 'Enviando…' : 'Enviar para a prefeitura'}
      </button>
      <Link className="link-secundario" to="/">
        Voltar
      </Link>
    </form>
  );
}

function Confirmacao({ resultado, aoNovo }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    setCopiado(await copiarTexto(resultado.protocolo));
  }
  return (
    <section className="confirmacao">
      <div className="confirmacao-icone">
        <Icone nome="check" tamanho={36} />
      </div>
      {resultado.confirmacao ? (
        <>
          <h1>Esse problema já foi registrado</h1>
          <p>Outra pessoa já avisou a prefeitura. Sua confirmação foi somada ao mesmo protocolo, o que ajuda a priorizar.</p>
        </>
      ) : (
        <>
          <h1>Recebemos seu registro</h1>
          <p>Guarde o protocolo para acompanhar o atendimento.</p>
        </>
      )}
      <div className="protocolo-caixa">
        <span className="protocolo-codigo">{resultado.protocolo}</span>
        <button type="button" className="btn btn-secundario" onClick={copiar}>
          <Icone nome="copiar" tamanho={18} /> {copiado ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <Link className="btn btn-primario btn-grande btn-bloco" to={`/protocolo/${resultado.protocolo}`}>
        Acompanhar protocolo
      </Link>
      <button type="button" className="link-secundario botao-link" onClick={aoNovo}>
        Registrar outro problema
      </button>
    </section>
  );
}
