// Controles de privacidade e LGPD (Lei 13.709/2018) do protótipo.
// Mesma lista de docs/governanca-lgpd.md. `estado`: 'feito' | 'parcial' | 'futuro'.
// Isto é um mapeamento do time para a demonstração, não parecer jurídico:
// a prefeitura (controladora) valida com o encarregado e o jurídico antes de usar.

export const PAPEIS = [
  { papel: 'Controlador', quem: 'Prefeitura', faz: 'Decide a finalidade e responde pelo tratamento.', base: 'art. 5º, VI' },
  { papel: 'Operador', quem: 'Empresa do Olho Vivo', faz: 'Trata os dados em nome da prefeitura, segundo o contrato.', base: 'art. 5º, VII e art. 39' },
  { papel: 'Encarregado', quem: 'Indicado pela prefeitura', faz: 'Canal com o cidadão e com a ANPD.', base: 'art. 41' },
  { papel: 'Titular', quem: 'Cidadão que registra', faz: 'Não informa nome nem contato. É identificável só pela foto ou pelo texto.', base: 'art. 5º, V' },
];

export const BASE_LEGAL = {
  resumo: 'Execução de políticas públicas pelo poder público (art. 7º, III, e art. 23): zeladoria e fiscalização de contratos.',
  nota: 'O consentimento não é a base legal. A caixa marcada no envio registra que o cidadão viu o aviso de privacidade e declara que a foto não mostra pessoas nem placas.',
};

export const CONTROLES = [
  {
    principio: 'Necessidade (art. 6º, III)',
    controle: 'O app não pede nome, CPF, telefone nem e-mail.',
    onde: 'Tela do cidadão',
    estado: 'feito',
  },
  {
    principio: 'Necessidade e segurança (art. 6º, III e VII)',
    controle: 'A foto é redesenhada no celular antes do envio: os metadados EXIF, incluindo o GPS da câmera, são apagados.',
    onde: 'Tela do cidadão',
    estado: 'feito',
  },
  {
    principio: 'Prevenção (art. 6º, VIII)',
    controle: 'CPF, telefone, e-mail e placa digitados na descrição são trocados por [removido] antes de gravar.',
    onde: 'Tela do cidadão e mock. Falta no back.',
    estado: 'parcial',
  },
  {
    principio: 'Necessidade (art. 6º, III)',
    controle: 'A localização é opcional e guardada com 4 casas decimais (cerca de 11 m), o suficiente para achar o local.',
    onde: 'Tela do cidadão',
    estado: 'feito',
  },
  {
    principio: 'Necessidade (art. 6º, III)',
    controle: 'A foto é opcional. Sem foto, o registro entra com confiança menor e o fiscal confere.',
    onde: 'Tela do cidadão e mock. Falta no back.',
    estado: 'parcial',
  },
  {
    principio: 'Transparência (art. 6º, VI, e art. 9º)',
    controle: 'Aviso de privacidade na tela do cidadão, com finalidade, base legal, retenção e direitos.',
    onde: 'Página Privacidade',
    estado: 'feito',
  },
  {
    principio: 'Livre acesso (art. 6º, IV)',
    controle: 'A consulta pelo protocolo mostra só o andamento: sem foto, triagem, contrato nem localização.',
    onde: 'Tela do cidadão e back',
    estado: 'feito',
  },
  {
    principio: 'Término do tratamento (art. 15 e 16)',
    controle: 'Foto, descrição, referência e localização são eliminadas 90 dias depois da resolução. Ficam só dados sem identificação, para estatística.',
    onde: 'Mock. Falta no back.',
    estado: 'parcial',
  },
  {
    principio: 'Segurança (art. 46)',
    controle: 'Gestão com login (senha com hash scrypt, token de 8 h), limite de tentativas e limite de envios por IP sem gravar o IP.',
    onde: 'Back',
    estado: 'feito',
  },
  {
    principio: 'Responsabilização (art. 6º, X, e art. 37)',
    controle: 'Histórico de status que só recebe novos passos, com data e hora. A sugestão da IA e a decisão do fiscal ficam separadas.',
    onde: 'Back e Gestão',
    estado: 'feito',
  },
  {
    principio: 'Não discriminação (art. 6º, IX)',
    controle: 'A fila ordena por gravidade, não pelo número de confirmações, para bairros com mais moradores não passarem na frente.',
    onde: 'Gestão',
    estado: 'feito',
  },
  {
    principio: 'Necessidade (art. 6º, III)',
    controle: 'Fornecedores pessoa física e o campo usuarioNome do PNCP ficam fora da base de contratos.',
    onde: 'Script de dados',
    estado: 'feito',
  },
  {
    principio: 'Prevenção (art. 6º, VIII)',
    controle: 'Borrar rostos e placas na foto automaticamente.',
    onde: 'Hoje o cidadão declara que a foto não mostra pessoas nem placas.',
    estado: 'futuro',
  },
  {
    principio: 'Direitos do titular (art. 18)',
    controle: 'Pedido de exclusão do próprio registro pelo protocolo.',
    onde: 'Hoje o pedido vai pelo canal do encarregado.',
    estado: 'futuro',
  },
  {
    principio: 'Relatório de impacto (art. 38)',
    controle: 'Relatório de impacto à proteção de dados (RIPD) feito com a prefeitura antes do piloto.',
    onde: 'Documento',
    estado: 'futuro',
  },
  {
    principio: 'Incidentes (art. 48)',
    controle: 'Plano de resposta e comunicação de incidente à ANPD e aos titulares.',
    onde: 'Documento',
    estado: 'futuro',
  },
];
