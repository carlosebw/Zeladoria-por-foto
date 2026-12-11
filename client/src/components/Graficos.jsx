// Gráficos simples em HTML e CSS (sem biblioteca). Cada barra é um link: clicar abre a lista filtrada.
import { Link } from 'react-router-dom';

// itens: [{ chave, rotulo, valor, detalhe?, cor?, to?, etiqueta? }]
export function BarrasHorizontais({ itens, vazio = 'Sem dados.', formatar = (v) => v }) {
  if (!itens.length) return <p className="dica">{vazio}</p>;
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className="barras">
      {itens.map((i) => {
        const conteudo = (
          <>
            <span className="barra-rotulo">
              {i.rotulo}
              {i.etiqueta}
            </span>
            <span className="barra-trilho">
              <span className={`barra-cheia cor-${i.cor || 'azul'}`} style={{ width: `${Math.max(4, (i.valor / max) * 100)}%` }} />
            </span>
            <span className="barra-valor-texto">{formatar(i.valor)}</span>
          </>
        );
        return (
          <li key={i.chave} title={i.detalhe || `${i.rotulo}: ${formatar(i.valor)}`}>
            {i.to ? (
              <Link to={i.to} className="barra-linha">
                {conteudo}
              </Link>
            ) : (
              <div className="barra-linha">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// colunas: [{ chave, rotulo, valor, detalhe?, destaque?, to? }]
export function Colunas({ colunas, altura = 140, vazio = 'Sem dados.' }) {
  if (!colunas.some((c) => c.valor > 0)) return <p className="dica">{vazio}</p>;
  const max = Math.max(...colunas.map((c) => c.valor), 1);
  return (
    <div className="colunas" style={{ height: altura + 44 }}>
      {colunas.map((c) => {
        const corpo = (
          <>
            <span className="coluna-numero">{c.valor || ''}</span>
            <span className="coluna-trilho" style={{ height: altura }}>
              <span className={`coluna-cheia ${c.destaque ? 'destaque' : ''}`} style={{ height: `${(c.valor / max) * 100}%` }} />
            </span>
            <span className="coluna-rotulo">{c.rotulo}</span>
          </>
        );
        return c.to && c.valor > 0 ? (
          <Link key={c.chave} to={c.to} className="coluna" title={c.detalhe}>
            {corpo}
          </Link>
        ) : (
          <div key={c.chave} className="coluna" title={c.detalhe}>
            {corpo}
          </div>
        );
      })}
    </div>
  );
}
