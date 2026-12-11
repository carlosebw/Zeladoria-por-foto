import { Icone } from '../../components/ui.jsx';

// Mostrado no lugar das tabelas de contratos quando a prefeitura ativa ainda não tem
// recorte do PNCP carregado. O texto vem do back (campo `aviso`).
export default function AvisoRecorte({ aviso, titulo }) {
  if (!aviso) return null;
  return (
    <div className="cartao aviso-recorte" role="status">
      <Icone nome="alerta" tamanho={22} />
      <div>
        {titulo && <strong>{titulo}</strong>}
        <p>{aviso}</p>
        <p className="dica">As ocorrências dos cidadãos continuam chegando normalmente. Os contratos aparecem assim que o recorte for carregado.</p>
      </div>
    </div>
  );
}
