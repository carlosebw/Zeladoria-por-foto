import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../../api/index.js';
import { falhaDeRede, guardarNaFila } from '../../api/filaOffline.js';
import { buscarEndereco, PRECISAO_ENDERECO_M } from '../../api/endereco.js';
import { CONSENTIMENTO_TEXTO, CONSENTIMENTO_VERSAO } from '../../constants.js';
import { Erro, Icone } from '../../components/ui.jsx';
import { arredondarCoordenada, copiarTexto, kmForaDaCidade, mascararDadosPessoais, prepararFoto } from '../../utils.js';

const LIMITE = 280;
const Reconhecimento = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

const PRECISAO_BOA = 30; // metros
const PRECISAO_MEDIA = 100;
const TEMPO_GPS_MS = 8000;
const BUSCA_FECHADA = { aberta: false, texto: '', estado: 'nada', itens: [], msg: '' };

const MSG_VOZ = {
  'not-allowed': 'Você não permitiu o microfone. Libere nas configurações do navegador ou escreva a descrição.',
  'service-not-allowed': 'O navegador não liberou o ditado. Escreva a descrição.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
  'audio-capture': 'Nenhum microfone encontrado. Escreva a descrição.',
  network: 'O ditado precisa de internet. Escreva a descrição.',
  aborted: '',
};

const fmtTempo = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Precisão do GPS em linguagem simples.
function sobrePrecisao(m) {
  if (m <= PRECISAO_BOA) return { nivel: 'boa', titulo: 'Precisão boa', texto: `O ponto marcado está a até ${m} m de onde você está.` };
  if (m <= PRECISAO_MEDIA) return { nivel: 'media', titulo: 'Precisão média', texto: `O ponto pode estar a até ${m} m de onde você está.` };
  return {
    nivel: 'baixa',
    titulo: 'Precisão baixa',
    texto: `O ponto pode estar a até ${m} m de onde você está, mais ou menos um quarteirão. Confira o bairro e o ponto de referência.`,
  };
}

export default function Registrar() {
  const { cidade } = useOutletContext(); // escolhida na primeira tela do cidadão
  const [foto, setFoto] = useState(null); // { blob, dataUrl }
  const [semFoto, setSemFoto] = useState(false); // quem não consegue fotografar (no carro, de noite) envia só o texto
  const [descricao, setDescricao] = useState('');
  const [bairro, setBairro] = useState('');
  const [endereco, setEndereco] = useState('');
  const [local, setLocal] = useState({ estado: 'nenhum' }); // nenhum | buscando | ok | erro
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState(null);
  const [guardado, setGuardado] = useState(false); // sem internet: ficou na fila do celular
  const [ouvindo, setOuvindo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [erroVoz, setErroVoz] = useState('');
  const [site, setSite] = useState(''); // isca anti-spam: pessoa não vê nem preenche
  const inputFoto = useRef(null);
  const reconhecimento = useRef(null);
  const textoAntes = useRef(''); // o que já estava escrito quando o ditado começou
  const vigiaGps = useRef(null);
  const limiteGps = useRef(null);
  // Busca de endereço, para quem não está no local (ex.: tirou a foto ontem).
  const [busca, setBusca] = useState(BUSCA_FECHADA);
  const buscaAtual = useRef(0); // descarta resposta atrasada de uma busca anterior  // GPS fora da cidade escolhida (ex.: em Florianópolis registrando para Joinville): não deixa enviar com esse ponto.
  const foraKm = local.estado === 'ok' ? kmForaDaCidade(cidade.ibge, local.valor) : null;

  useEffect(
    () => () => {
      reconhecimento.current?.abort?.();
      pararGps();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Cronômetro do ditado.
  useEffect(() => {
    if (!ouvindo) return undefined;
    setSegundos(0);
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [ouvindo]);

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

  function pararGps() {
    if (vigiaGps.current != null) navigator.geolocation?.clearWatch(vigiaGps.current);
    vigiaGps.current = null;
    clearTimeout(limiteGps.current);
  }

  // O primeiro ponto do celular costuma vir da rede, com precisão ruim. Por isso o GPS fica
  // ligado alguns segundos e guarda o melhor ponto, mostrando a precisão melhorar na tela.
  function pegarLocalizacao() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocal({ estado: 'erro', msg: 'A localização só funciona em endereço seguro (https ou localhost). Toque em "Escolher endereço".' });
      return;
    }
    pararGps();
    setBusca(BUSCA_FECHADA);
    setLocal({ estado: 'buscando' });
    let melhor = null;
    const concluir = (msgSemPonto) => {
      pararGps();
      setLocal(melhor ? { estado: 'ok', valor: melhor } : { estado: 'erro', msg: msgSemPonto });
    };
    vigiaGps.current = navigator.geolocation.watchPosition(
      (p) => {
        const v = {
          // 4 casas decimais (cerca de 11 m): basta para achar o local e expõe menos (LGPD: necessidade).
          lat: arredondarCoordenada(p.coords.latitude),
          lng: arredondarCoordenada(p.coords.longitude),
          precisao_m: Math.round(p.coords.accuracy),
        };
        if (!melhor || v.precisao_m < melhor.precisao_m) {
          melhor = v;
          setLocal({ estado: 'buscando', valor: v });
        }
        if (v.precisao_m <= PRECISAO_BOA) concluir();
      },
      (e) =>
        concluir(
          e.code === 1
            ? 'Você não permitiu o uso da localização. Libere nas configurações do navegador ou toque em "Escolher endereço".'
            : 'Não foi possível pegar a localização. Tente em um lugar aberto ou toque em "Escolher endereço".',
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
    limiteGps.current = setTimeout(
      () => concluir('A localização demorou demais. Tente em um lugar aberto ou toque em "Escolher endereço".'),
      TEMPO_GPS_MS,
    );
  }

  // Ditado: o texto aparece enquanto a pessoa fala (resultados parciais) e a tela mostra
  // que o microfone está ligado. Para sozinho depois de uma pausa; tocar de novo continua o texto.
  function ditar() {
    if (ouvindo) {
      reconhecimento.current?.stop();
      return;
    }
    setErroVoz('');
    const r = new Reconhecimento();
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    textoAntes.current = descricao.trim();
    r.onresult = (ev) => {
      const falado = Array.from(ev.results).map((x) => x[0].transcript).join(' ').trim();
      const junto = [textoAntes.current, falado].filter(Boolean).join(' ');
      setDescricao(junto.slice(0, LIMITE));
    };
    r.onerror = (ev) => setErroVoz(MSG_VOZ[ev.error] || 'Não foi possível usar o ditado. Escreva a descrição.');
    r.onend = () => setOuvindo(false);
    reconhecimento.current = r;
    try {
      r.start();
      setOuvindo(true);
    } catch {
      setErroVoz('Não foi possível ligar o microfone. Escreva a descrição.');
    }
  }

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    if (!descricao.trim()) return setErro('Descreva o problema em poucas palavras.');
    if (!bairro.trim()) return setErro('Informe o bairro.');
    if (local.estado !== 'ok') return setErro('Informe a localização: toque em "Estou no local" ou em "Escolher endereço".');
    if (!aceite) return setErro('Confirme o aviso de privacidade.');
    if (foraKm != null) return setErro(`A localização está fora de ${cidade.nome}. Remova a localização ou troque de cidade.`);
    setEnviando(true);
    const dados = {
        foto: semFoto ? null : foto, // foto é opcional; sem ela a confiança da triagem cai
        // CPF, telefone, e-mail e placa saem do texto antes de sair do celular.
        descricao: mascararDadosPessoais(descricao).texto,
        bairro,
        endereco: mascararDadosPessoais(endereco).texto,
        localizacao: local.valor,
        consentimentoVersao: CONSENTIMENTO_VERSAO,
        municipioIbge: cidade.ibge,
        site,
    };
    // Sem internet (ou falha de rede), a ocorrência completa vai para a fila do IndexedDB
    // e é enviada sozinha quando a conexão voltar (ver CidadaoLayout).
    const guardar = async () => {
      try {
        await guardarNaFila(dados);
        setGuardado(true);
      } catch {
        setErro('Sem internet e não foi possível guardar no celular. Tente de novo quando a conexão voltar.');
      }
    };
    try {
      if (!navigator.onLine) {
        await guardar();
        return;
      }
      const r = await api.criarOcorrencia(dados);
      setResultado(r);
    } catch (err) {
      if (falhaDeRede(err)) {
        await guardar();
        return;
      }
      // 429 limite_envios e 422 foto_invalida: a mensagem do back já explica o que fazer.
      // O formulário fica preenchido para a pessoa tentar de novo depois.
      if (err.codigo === 'limite_envios') setErro(err.message || 'Muitos envios em pouco tempo. Tente de novo em alguns minutos.');
      else setErro(err.message || 'Não foi possível enviar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function buscarLocal() {
    const texto = busca.texto.trim();
    if (texto.length < 3) {
      setBusca((b) => ({ ...b, estado: 'erro', itens: [], msg: 'Digite a rua, a esquina ou um lugar conhecido.' }));
      return;
    }
    const minha = ++buscaAtual.current;
    setBusca((b) => ({ ...b, estado: 'buscando', itens: [], msg: '' }));
    try {
      const itens = await buscarEndereco(texto, cidade);
      if (minha !== buscaAtual.current) return;
      setBusca((b) => ({
        ...b,
        estado: itens.length ? 'ok' : 'erro',
        itens,
        msg: itens.length ? '' : `Nada encontrado em ${cidade.nome}. Tente escrever de outro jeito, uma esquina ou um lugar conhecido.`,
      }));
    } catch (e) {
      if (minha === buscaAtual.current) setBusca((b) => ({ ...b, estado: 'erro', itens: [], msg: e.message }));
    }
  }

  // Escolher um resultado vale como localização e completa bairro e referência se estiverem vazios.
  function escolherEndereco(item) {
    pararGps();
    buscaAtual.current++;
    setLocal({
      estado: 'ok',
      valor: { lat: item.lat, lng: item.lng, precisao_m: PRECISAO_ENDERECO_M, origem: 'endereco', rotulo: item.rotulo },
    });
    if (!bairro.trim() && item.bairro) setBairro(item.bairro);
    if (!endereco.trim() && item.rua) setEndereco(item.rua);
    setBusca(BUSCA_FECHADA);
  }

  function abrirBusca() {
    pararGps();
    setLocal({ estado: 'nenhum' });
    setBusca({ ...BUSCA_FECHADA, aberta: true });
  }

  function recomecar() {
    setBusca(BUSCA_FECHADA);    pararGps();
    reconhecimento.current?.abort?.();
    setFoto(null);
    setSemFoto(false);
    setDescricao('');
    setBairro('');
    setEndereco('');
    setLocal({ estado: 'nenhum' });
    setAceite(false);
    setResultado(null);
    setErro('');
  }

  if (resultado) return <Confirmacao resultado={resultado} aoNovo={recomecar} />;
  if (guardado) {
    return (
      <section className="form-cidadao">
        <div className="aviso-offline-salvo" role="status">
          <Icone nome="semFoto" tamanho={20} />
          <p>Sem internet. Seu registro foi salvo no celular e será enviado automaticamente quando a conexão voltar.</p>
        </div>
        <button type="button" className="btn btn-primario btn-grande btn-bloco" onClick={() => { setGuardado(false); recomecar(); }}>
          Registrar outro problema
        </button>
      </section>
    );
  }

  const podeDitar = Boolean(Reconhecimento) && window.isSecureContext;
  const pessoais = [...new Set([...mascararDadosPessoais(descricao).encontrados, ...mascararDadosPessoais(endereco).encontrados])];

  return (
    <form className="form-cidadao" onSubmit={enviar} noValidate>
      <h1>Registrar problema</h1>
      <p className="dica">Vai para a Prefeitura de {cidade.nome}.</p>

      <input
        ref={inputFoto}
        type="file"
        accept="image/*"
        capture="environment"
        className="oculto"
        onChange={aoEscolherFoto}
      />
      {semFoto ? (
        <div className="aviso-sem-foto">
          <div className="local-titulo">
            <Icone nome="semFoto" tamanho={20} />
            <strong>Enviando sem foto</strong>
          </div>
          <p>Sem foto, a prefeitura confere o tipo do problema antes de encaminhar. Capriche na descrição e, se puder, use a localização.</p>
          <p className="dica">
            Se estiver dirigindo, pare em local seguro ou peça a um passageiro para registrar. Dá para ditar a descrição pelo microfone.
          </p>
          <button type="button" className="botao-link" onClick={() => setSemFoto(false)}>
            Quero tirar uma foto
          </button>
        </div>
      ) : foto ? (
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
          <strong>Tirar foto (opcional)</strong>
          <span>Mostre só o problema, sem pessoas nem placas</span>
        </button>
      )}
      {!foto && !semFoto && (
        <button type="button" className="link-secundario botao-link sem-foto-link" onClick={() => setSemFoto(true)}>
          Não consigo tirar foto agora: enviar sem foto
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
            readOnly={ouvindo}
            className={ouvindo ? 'gravando' : ''}
            placeholder={ouvindo ? 'Pode falar…' : 'Ex.: boca de lobo entupida, água invadindo a calçada'}
          />
          {podeDitar && (
            <button
              type="button"
              className={`btn-icone ${ouvindo ? 'ativo' : ''}`}
              onClick={ditar}
              aria-pressed={ouvindo}
              aria-label={ouvindo ? 'Parar de ditar' : 'Ditar a descrição'}
              title={ouvindo ? 'Parar de ditar' : 'Ditar a descrição'}
            >
              <Icone nome="microfone" />
            </button>
          )}
        </div>
        {ouvindo && (
          <div className="gravando-status" role="status" aria-live="polite">
            <span className="gravando-ponto" aria-hidden="true" />
            <span className="gravando-ondas" aria-hidden="true">
              <i /><i /><i /><i /><i />
            </span>
            <span>
              <strong>Ouvindo {fmtTempo(segundos)}</strong> · fale a descrição. Toque no microfone para parar.
            </span>
          </div>
        )}
        {erroVoz && <span className="dica dica-erro">{erroVoz}</span>}
        {pessoais.length > 0 && (
          <span className="dica dica-alerta" role="status">
            Vamos remover do texto antes de enviar: {pessoais.join(', ')}. Não escreva dados seus ou de outras pessoas.
          </span>
        )}
        <span className="dica">
          {ouvindo ? 'O áudio não é gravado nem enviado à prefeitura, só o texto. ' : ''}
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
        <span className="campo-rotulo">Localização do problema</span>
        {local.estado === 'ok' && <CartaoLocal valor={local.valor} aoAtualizar={pegarLocalizacao} aoBuscar={abrirBusca} aoRemover={() => setLocal({ estado: 'nenhum' })} />}
        {foraKm != null && (
          <div className="aviso aviso-alerta" role="alert">
            <p>
              Sua localização está a cerca de {foraKm} km de {cidade.nome}, fora da cidade. A prefeitura só atende problemas dentro do
              município. Escolha o endereço do problema ou troque de cidade no topo da tela.
            </p>
            <button type="button" className="btn btn-secundario btn-pequeno" onClick={abrirBusca}>
              <Icone nome="lupa" tamanho={16} /> Escolher endereço
            </button>
          </div>
        )}
        {local.estado === 'buscando' && (
          <div className="local-card buscando" role="status" aria-live="polite">
            <div className="local-titulo">
              <span className="girando" aria-hidden="true" />
              <strong>Buscando sua localização…</strong>
            </div>
            <p className="dica">
              {local.valor
                ? `Precisão atual: ${local.valor.precisao_m} m. Melhorando por alguns segundos…`
                : 'Se o navegador perguntar, toque em "Permitir".'}
            </p>
          </div>
        )}
        {(local.estado === 'nenhum' || local.estado === 'erro') && !busca.aberta && (
          <>
            <div className="local-opcoes">
              <button type="button" className="btn btn-secundario" onClick={pegarLocalizacao}>
                <Icone nome="pin" tamanho={18} /> {local.estado === 'erro' ? 'Tentar de novo' : 'Estou no local'}
              </button>
              <button type="button" className="btn btn-secundario" onClick={abrirBusca}>
                <Icone nome="lupa" tamanho={18} /> Escolher endereço
              </button>
            </div>
            <span className="dica">Tirou a foto antes e já saiu de lá? Escolha o endereço do problema.</span>
          </>
        )}
        {busca.aberta && (
          <div className="local-card busca-endereco">
            <label className="local-titulo" htmlFor="busca-endereco">
              <Icone nome="lupa" tamanho={18} />
              <strong>Onde fica o problema?</strong>
            </label>
            <div className="busca-linha">
              <input
                id="busca-endereco"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                autoFocus
                value={busca.texto}
                placeholder="Ex.: Rua XV de Novembro, 1000"
                onChange={(e) => setBusca((b) => ({ ...b, texto: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault(); // Enter busca, não envia o formulário
                    buscarLocal();
                  }
                }}
              />
              <button type="button" className="btn btn-primario" onClick={buscarLocal} disabled={busca.estado === 'buscando'}>
                {busca.estado === 'buscando' ? <span className="girando" aria-hidden="true" /> : 'Buscar'}
                <span className="oculto-visual">{busca.estado === 'buscando' ? 'Buscando' : ''}</span>
              </button>
            </div>
            <div aria-live="polite">
              {busca.estado === 'buscando' && <p className="dica">Buscando em {cidade.nome}…</p>}
              {busca.estado === 'erro' && <p className="dica dica-erro">{busca.msg}</p>}
              {busca.itens.length > 0 && (
                <ul className="resultados-endereco">
                  {busca.itens.map((it) => (
                    <li key={`${it.lat},${it.lng},${it.rotulo}`}>
                      <button type="button" onClick={() => escolherEndereco(it)}>
                        <Icone nome="pin" tamanho={18} />
                        <span>
                          <strong>{it.rua || it.rotulo}</strong>
                          <span className="dica">{[it.bairro, cidade.nome].filter(Boolean).join(' · ')}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="dica">Só o texto digitado vai para o OpenStreetMap, para achar o ponto. Sem número, use uma esquina ou um lugar conhecido.</p>
            <button type="button" className="botao-link" onClick={() => setBusca(BUSCA_FECHADA)}>
              Cancelar
            </button>
          </div>
        )}
        {local.estado === 'erro' && <span className="dica dica-erro">{local.msg}</span>}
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
        <span>
          {CONSENTIMENTO_TEXTO}{' '}
          <Link to="/privacidade" target="_blank">
            Ler o aviso
          </Link>
        </span>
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

// Mostra o que foi registrado, em linguagem simples, e o que a pessoa pode fazer.
function CartaoLocal({ valor, aoAtualizar, aoBuscar, aoRemover }) {
  const porEndereco = valor.origem === 'endereco';
  const p = porEndereco
    ? { nivel: 'boa', titulo: 'pelo endereço', texto: valor.rotulo }
    : sobrePrecisao(valor.precisao_m);
  // Só abre o mapa se a pessoa tocar no link: nada é enviado a outro site antes disso.
  const mapa = `https://www.openstreetmap.org/?mlat=${valor.lat}&mlon=${valor.lng}#map=18/${valor.lat}/${valor.lng}`;
  return (
    <div className={`local-card ${p.nivel}`} role="status">
      <div className="local-titulo">
        <Icone nome={p.nivel === 'baixa' ? 'alerta' : 'check'} tamanho={18} />
        <strong>Localização registrada · {p.titulo}</strong>
      </div>
      <p>{p.texto}</p>
      {!porEndereco && p.nivel !== 'boa' && (
        <p className="dica">Para melhorar: ligue o GPS do celular, fique em um lugar aberto e toque em "Atualizar".</p>
      )}
      <p className="dica">
        A prefeitura usa o ponto para achar o local e juntar avisos do mesmo problema. Ele não aparece para outras pessoas.
      </p>
      <div className="local-acoes">
        <a className="btn btn-secundario btn-pequeno" href={mapa} target="_blank" rel="noreferrer noopener">
          <Icone nome="externo" tamanho={16} /> Ver no mapa
        </a>
        {porEndereco ? (
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={aoBuscar}>
            <Icone nome="lupa" tamanho={16} /> Trocar endereço
          </button>
        ) : (
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={aoAtualizar}>
            <Icone nome="pin" tamanho={16} /> Atualizar
          </button>
        )}
        <button type="button" className="botao-link" onClick={aoRemover}>
          Remover localização
        </button>
      </div>
    </div>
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
