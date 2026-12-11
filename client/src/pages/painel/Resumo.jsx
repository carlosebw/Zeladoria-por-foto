import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../api/index.js';
import { SituacaoBadge, categoriaNome } from '../../components/ui.jsx';

export default function Resumo() {
  const { municipioIbge } = useOutletContext();
  const [resumo, setResumo] = useState(null);

  useEffect(() => {
    setResumo(null);
    api.obterResumo({ municipioIbge }).then(setResumo);
  }, [municipioIbge]);

  if (!resumo) return <p>Carregando…</p>;
  const lacunas = resumo.linhas.filter((l) => l.lacuna);

  return (
    <section>
      <h2>Resumo por categoria</h2>
      {lacunas.length > 0 ? (
        <div className="destaque-lacuna" role="note">
          <strong>Onde considerar licitar:</strong>{' '}
          {lacunas.map((l) => `${categoriaNome(l.categoria)} (${l.abertas} abertas)`).join(', ')}.
          <br />
          <span className="dica">Muitas ocorrências (a partir de {resumo.limite}) e nenhuma contratação publicada no PNCP.</span>
        </div>
      ) : (
        <p className="dica">Nenhuma categoria com muitas ocorrências e sem contratação.</p>
      )}

      <div className="tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr><th>Categoria</th><th>Ocorrências abertas</th><th>Contratação</th></tr>
          </thead>
          <tbody>
            {resumo.linhas.map((l) => (
              <tr key={l.categoria} className={l.lacuna ? 'linha-lacuna' : ''}>
                <td>{categoriaNome(l.categoria)}</td>
                <td>{l.abertas}</td>
                <td>
                  <SituacaoBadge valor={l.situacao} />
                  {l.lacuna && <span className="badge badge-lacuna">Lacuna</span>}
                  {l.nota && <div className="dica">{l.nota}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
