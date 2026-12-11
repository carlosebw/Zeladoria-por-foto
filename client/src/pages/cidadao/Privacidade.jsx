import { Link } from 'react-router-dom';
import { CONSENTIMENTO_VERSAO, CONTATO_ENCARREGADO, DIAS_RETENCAO_APOS_RESOLUCAO } from '../../constants.js';

// Aviso de privacidade (LGPD, art. 9º e art. 23, I). Texto do time para o protótipo:
// a prefeitura revisa com o encarregado e o jurídico antes de publicar.
export default function Privacidade() {
  return (
    <article className="privacidade">
      <h1>Aviso de privacidade</h1>
      <p className="dica">Versão {CONSENTIMENTO_VERSAO}</p>

      <h2>Quem cuida dos dados</h2>
      <p>
        A prefeitura é a controladora dos dados. A empresa do Olho Vivo trata os dados em nome dela, só para as finalidades abaixo. Dúvidas e pedidos:{' '}
        {CONTATO_ENCARREGADO}.
      </p>

      <h2>Para que usamos</h2>
      <p>Para localizar o problema, encaminhar à equipe ou empresa responsável pelo serviço e informar o andamento pelo protocolo.</p>

      <h2>Base legal</h2>
      <p>Execução de políticas públicas de zeladoria pela prefeitura (Lei 13.709/2018, art. 7º, III, e art. 23).</p>

      <h2>O que recebemos</h2>
      <ul>
        <li>A foto do problema, se você enviar. Os dados escondidos da foto, como o GPS da câmera, são apagados no seu celular antes do envio.</li>
        <li>A descrição, o bairro e o ponto de referência. Telefone, e-mail, CPF e placa escritos no texto são removidos automaticamente.</li>
        <li>A localização, só se você tocar em "Usar minha localização". Guardamos o ponto com precisão de cerca de 11 metros.</li>
      </ul>

      <h2>O que não pedimos</h2>
      <p>Nome, CPF, telefone, e-mail ou cadastro. O ditado por voz transforma a fala em texto no próprio aparelho: o áudio não é gravado nem enviado.</p>

      <h2>Quem vê</h2>
      <p>
        Os fiscais da prefeitura e a empresa contratada para o serviço, que recebe o tipo, o local, a descrição e a foto. A consulta pelo protocolo
        mostra só o andamento.
      </p>

      <h2>Por quanto tempo</h2>
      <p>
        A foto, a descrição, o ponto de referência e a localização são eliminados {DIAS_RETENCAO_APOS_RESOLUCAO} dias depois que o problema é
        resolvido. Ficam o protocolo, o tipo, o bairro e as datas, sem identificar ninguém, para estatística e prestação de contas.
      </p>

      <h2>Seus direitos</h2>
      <p>
        Você pode pedir informação, correção ou eliminação do seu registro (art. 18 da LGPD) pelo canal do encarregado, informando o número do
        protocolo.
      </p>

      <h2>Cuidados ao registrar</h2>
      <p>
        Fotografe só o problema, sem pessoas nem placas de veículos. Se estiver dirigindo, pare em local seguro ou peça a um passageiro para registrar.
      </p>

      <Link className="btn btn-primario btn-bloco" to="/registrar">
        Registrar problema
      </Link>
      <Link className="link-secundario" to="/">
        Voltar ao início
      </Link>
    </article>
  );
}
