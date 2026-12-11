import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/index.js';
import { STATUS, STATUS_ORDEM } from '../../constants.js';
import { fmtData } from '../../components/ui.jsx';

export default function Consultar() {
  const [params] = useSearchParams();
  const [codigo, setCodigo] = useState(params.get('protocolo') || '');
  const [resultado, setResultado] = useState(undefined); // undefined = não buscou, null = não achou
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function buscar(valor) {
    if (!valor.trim()) return;
    setCarregando(true);
    setErro('');
    try {
      setResultado(await api.consultarProtocolo(valor));
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    const inicial = params.get('protocolo');
    if (inicial) buscar(inicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const indice = resultado ? STATUS_ORDEM.indexOf(resultado.status) : -1;

  return (
    <section className="cartao">
      <h2>Consultar protocolo</h2>
      <form onSubmit={(e) => { e.preventDefault(); buscar(codigo); }}>
        <label className="campo">
          Número do protocolo
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="ZEL-XXXXXXXX" autoCapitalize="characters" />
        </label>
        <button className="btn btn-grande" type="submit" disabled={carregando || !codigo.trim()}>
          {carregando ? 'Buscando…' : 'Consultar'}
        </button>
      </form>

      {erro && <p className="aviso-erro" role="alert">{erro}</p>}
      {resultado === null && <p className="aviso-erro">Protocolo não encontrado. Confira o número.</p>}

      {resultado && (
        <div className="status-bloco">
          <p>Protocolo <strong>{resultado.protocolo}</strong></p>
          <ol className="linha-status">
            {STATUS_ORDEM.map((s, i) => (
              <li key={s} className={i < indice ? 'feito' : i === indice ? 'atual' : ''}>{STATUS[s]}</li>
            ))}
          </ol>
          <p className="dica">Atualizado em {fmtData(resultado.atualizadaEm)}</p>
        </div>
      )}
    </section>
  );
}
