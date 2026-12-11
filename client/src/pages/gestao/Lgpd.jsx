import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BASE_LEGAL, CONTROLES, PAPEIS } from '../../lgpd.js';
import { Etiqueta } from '../../components/ui.jsx';

const ROTULO = { feito: 'Feito', parcial: 'Parcial', futuro: 'Futuro' };
const COR = { feito: 'verde', parcial: 'laranja', futuro: 'cinza' };

export default function Lgpd() {
  const [filtro, setFiltro] = useState('');
  const contagem = Object.fromEntries(Object.keys(ROTULO).map((k) => [k, CONTROLES.filter((c) => c.estado === k).length]));
  const lista = CONTROLES.filter((c) => !filtro || c.estado === filtro);

  return (
    <div className="pagina">
      <div className="pagina-titulo">
        <h1>Privacidade e LGPD</h1>
        <p className="dica">
          Como o Olho Vivo trata dados pessoais segundo a Lei 13.709/2018. Mapeamento do time para o protótipo: a prefeitura valida com o encarregado
          e o jurídico antes do piloto.
        </p>
      </div>

      <section className="cartao">
        <h2>Retenção de 90 dias</h2>
        <p>
          Ao subir e a cada hora, o back apaga a foto, a descrição, o ponto de referência e a localização das ocorrências resolvidas há mais de
          90 dias. Ficam o tipo, o bairro, as datas e o status, para os indicadores. O histórico da ocorrência registra "dados pessoais apagados
          (retenção de 90 dias)".
        </p>
      </section>
      <div className="resumo-radar lgpd-resumo">
        {Object.keys(ROTULO).map((k) => (
          <button
            key={k}
            type="button"
            className={`cartao filtro-cartao destaque-${COR[k]} ${filtro === k ? 'ativo' : ''}`}
            onClick={() => setFiltro(filtro === k ? '' : k)}
            title="Clique para filtrar"
          >
            <span className="indicador-numero">{contagem[k]}</span>
            <span>controles {ROTULO[k].toLowerCase()}s</span>
          </button>
        ))}
      </div>

      <div className="duas-colunas">
        <section className="cartao sem-padding">
          <div className="tabela-wrap alta">
            <table className="tabela tabela-lgpd">
              <thead>
                <tr>
                  <th>Princípio ou artigo</th>
                  <th>Controle</th>
                  <th>Onde</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.controle}>
                    <td className="dica">{c.principio}</td>
                    <td>{c.controle}</td>
                    <td className="dica">{c.onde}</td>
                    <td>
                      <Etiqueta cor={COR[c.estado]}>{ROTULO[c.estado]}</Etiqueta>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="detalhe-coluna">
          <section className="cartao">
            <h2>Base legal</h2>
            <p>{BASE_LEGAL.resumo}</p>
            <p className="dica">{BASE_LEGAL.nota}</p>
          </section>
          <section className="cartao">
            <h2>Papéis</h2>
            <dl className="dados">
              {PAPEIS.map((p) => (
                <div key={p.papel} className="dados-linha">
                  <dt>{p.papel}</dt>
                  <dd>
                    <strong>{p.quem}.</strong> {p.faz} <span className="dica">({p.base})</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="cartao">
            <h2>O que o cidadão vê</h2>
            <p className="dica">O aviso de privacidade fica no app do cidadão e é aceito antes de cada envio.</p>
            <Link className="btn btn-secundario" to="/privacidade" target="_blank">
              Abrir aviso de privacidade
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
