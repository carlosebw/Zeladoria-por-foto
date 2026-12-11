<#
Gera a fixture de contratos reais do PNCP usada pelo front no modo mock.

Fonte: API de consulta do PNCP, /api/consulta/v1/contratos (filtra pela data de publicacao).
Saida: client/src/api/mock/contratos_joinville_2026.json

Uso, baixando do PNCP (6 paginas para Joinville em 2026, cerca de 3 minutos):
  powershell -ExecutionPolicy Bypass -File scripts\gerar-fixture-pncp.ps1

Uso, reaproveitando paginas ja baixadas (arquivos pagina_1.json, pagina_2.json, ...):
  powershell -ExecutionPolicy Bypass -File scripts\gerar-fixture-pncp.ps1 -Entrada data\bruto

As regras de categoria e natureza abaixo sao decisao do time e aproximadas.
A lista $Excluir guarda as correcoes manuais, cada uma com o motivo.
#>
param(
  [string]$Cnpj = '83169623000110',
  [string]$Municipio = 'Joinville',
  [string]$MunicipioIbge = '4209102',
  [string]$DataInicial = '20260101',
  [string]$DataFinal = '20261211',
  [string]$Entrada = '',
  [string]$Saida = ''
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$raiz = Split-Path -Parent $PSScriptRoot
if (-not $Saida) { $Saida = Join-Path $raiz 'client\src\api\mock\contratos_joinville_2026.json' }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$base = 'https://pncp.gov.br/api/consulta/v1/contratos'

# ---------- 1. Baixar (ou ler) as paginas ----------
function Baixar-Pagina([int]$n, [string]$destino) {
  $url = "${base}?dataInicial=$DataInicial&dataFinal=$DataFinal&cnpjOrgao=$Cnpj&pagina=$n&tamanhoPagina=500"
  for ($tentativa = 1; $tentativa -le 4; $tentativa++) {
    $codigo = curl.exe -s -o $destino -w '%{http_code}' --max-time 150 $url
    if ($codigo -eq '200') { return }
    # 429 (excesso de chamadas) e 504 (timeout do PNCP) sao comuns: espera e tenta de novo.
    $espera = 15 * [math]::Pow(2, $tentativa - 1)
    Write-Host "pagina ${n}: http $codigo, nova tentativa em $espera s"
    Start-Sleep -Seconds $espera
  }
  throw "Falha ao baixar a pagina $n do PNCP."
}

if (-not $Entrada) {
  $Entrada = Join-Path $raiz 'data\bruto'
  New-Item -ItemType Directory -Force -Path $Entrada | Out-Null
  $n = 1; $total = 1
  while ($n -le $total) {
    $arq = Join-Path $Entrada "pagina_$n.json"
    Baixar-Pagina $n $arq
    $total = ([IO.File]::ReadAllText($arq, $utf8) | ConvertFrom-Json).totalPaginas
    Write-Host "pagina $n de $total baixada"
    $n++
    Start-Sleep -Seconds 4   # pausa entre paginas para reduzir a chance de 429
  }
  $baixadoEm = Get-Date
} else {
  # Sem download: a data do recorte é a do arquivo de página mais recente.
  $baixadoEm = (Get-ChildItem $Entrada -Filter '*.json' | Sort-Object LastWriteTime | Select-Object -Last 1).LastWriteTime
}
$dataRecorte = $baixadoEm.ToString('yyyy-MM-dd')

$registros = @()
$totalRegistros = 0
Get-ChildItem $Entrada -Filter '*.json' | Sort-Object Name | ForEach-Object {
  $j = [IO.File]::ReadAllText($_.FullName, $utf8) | ConvertFrom-Json
  $totalRegistros = $j.totalRegistros
  $registros += $j.data
}
if ($registros.Count -ne $totalRegistros) {
  throw "Leitura incompleta: $($registros.Count) de $totalRegistros registros."
}

# ---------- 2. Regras (decisao do time, aproximadas) ----------
# Natureza: compra de material e obra pontual nao cobrem um problema na rua.
$reMaterial = '^\s*(Aquisi|Fornecimento|Registro de Pre)'
$reObra = 'execu[cç][aã]o (de|da) (obra|pavimenta)|Pavimenta[cç][aã]o .* da Rua'
# Categorias do front. A ordem importa: a primeira que casar vence.
$categorias = [ordered]@{
  drenagem   = 'reparos? em redes? de drenagem|manuten[cç][aã]o (de|da|das) (rede|redes|galerias?) de drenagem|limpeza de (bocas? de lobo|galerias)'
  buraco     = 'manuten[cç][aã]o (do|de) cal[cç]amento|manuten[cç][aã]o corretiva em vias|tapa.?buraco|recapeamento|manuten[cç][aã]o de vias'
  sinalizacao = 'placas de sinaliza[cç][aã]o|sinaliza[cç][aã]o (vi[aá]ria|indicativa|vertical|horizontal)'
  calcada    = 'passeios?|cal[cç]adas?|meio.?fio'
  poda       = 'poda|ro[cç]ada|supress[aã]o de [aá]rvores|arboriza'
  iluminacao = 'ilumina[cç][aã]o p[uú]blica|luminot[eé]cnic'
  lixo       = 'coleta de (lixo|res[ií]duos)|limpeza urbana|varri[cç][aã]o'
}
# Correcoes manuais: objetos que casam com a regra mas nao cobrem problema de rua.
$Excluir = @(
  @{ padrao = 'Secretaria de Educa'; motivo = 'Roçada e calçadas de unidades da Secretaria de Educação, não de via pública.' }
)

# ---------- 3. Normalizar ----------
$hoje = [datetime]::ParseExact($dataRecorte, 'yyyy-MM-dd', $null)
$saidaContratos = @()
$descartados = [ordered]@{ nao_pessoa_juridica = 0; sem_categoria = 0; material = 0; obra = 0; manual = 0; vencido = 0 }
foreach ($r in $registros) {
  $obj = [string]$r.objetoContrato
  # Fornecedor pessoa física é dado pessoal: fica fora da fixture.
  if ($r.tipoPessoa -ne 'PJ') { $descartados.nao_pessoa_juridica++; continue }
  $cat = $null; $trecho = $null
  foreach ($k in $categorias.Keys) {
    $m = [regex]::Match($obj, $categorias[$k], 'IgnoreCase')
    if ($m.Success) { $cat = $k; $trecho = $m.Value; break }
  }
  if (-not $cat) { $descartados.sem_categoria++; continue }
  if ($obj -match $reMaterial) { $descartados.material++; continue }
  if ($obj -match $reObra) { $descartados.obra++; continue }
  if (@($Excluir | Where-Object { $obj -match $_.padrao }).Count -gt 0) { $descartados.manual++; continue }
  if ([datetime]$r.dataVigenciaFim -lt $hoje) { $descartados.vencido++; continue }

  # numeroControlePNCP = {cnpj}-2-{sequencial}/{ano}. O link usa esse ano, não o anoContrato.
  $partes = [regex]::Match($r.numeroControlePNCP, '^(\d{14})-\d-(\d+)/(\d{4})$')
  $link = 'https://pncp.gov.br/app/contratos/{0}/{1}/{2}' -f $partes.Groups[1].Value, $partes.Groups[3].Value, [int]$partes.Groups[2].Value

  $saidaContratos += [ordered]@{
    id_pncp         = $r.numeroControlePNCP
    numero          = $r.numeroContratoEmpenho
    objeto          = $obj.Trim()
    categoria       = $cat
    natureza        = 'servico'
    regional        = $null
    empresa         = [ordered]@{ nome = ([string]$r.nomeRazaoSocialFornecedor).Trim(); cnpj = $r.niFornecedor }
    valor           = [double]$r.valorGlobal
    vigencia_inicio = $r.dataVigenciaInicio
    vigencia_fim    = $r.dataVigenciaFim
    compra_id_pncp  = $r.numeroControlePncpCompra
    trecho_casado   = $trecho
    link            = $link
  }
}
$saidaContratos = $saidaContratos | Sort-Object { $_.categoria }, { $_.vigencia_fim }, { $_.id_pncp }

$fixture = [ordered]@{
  meta = [ordered]@{
    fonte           = 'PNCP, API de consulta de contratos'
    endpoint        = "${base}?dataInicial=$DataInicial&dataFinal=$DataFinal&cnpjOrgao=$Cnpj&pagina=N&tamanhoPagina=500"
    municipio       = $Municipio
    municipio_ibge  = $MunicipioIbge
    cnpj_orgao      = $Cnpj
    janela          = @("$($DataInicial.Substring(0,4))-$($DataInicial.Substring(4,2))-$($DataInicial.Substring(6,2))", "$($DataFinal.Substring(0,4))-$($DataFinal.Substring(4,2))-$($DataFinal.Substring(6,2))")
    data_recorte    = $dataRecorte
    baixado_em      = $baixadoEm.ToString('yyyy-MM-ddTHH:mm:sszzz')
    total_registros = $totalRegistros
    total_fixture   = @($saidaContratos).Count
    descartados     = $descartados
    correcoes_manuais = @($Excluir | ForEach-Object { $_.motivo })
    regras          = 'Só contratos de serviço (sem compra de material e sem obra pontual), de pessoa jurídica, vigentes na data do recorte e com categoria casada por palavra-chave no objeto. O campo regional não existe no PNCP.'
  }
  contratos = @($saidaContratos)
}
[IO.File]::WriteAllText($Saida, ($fixture | ConvertTo-Json -Depth 6), $utf8)
Write-Host "Fixture gravada em $Saida com $(@($saidaContratos).Count) contratos de $totalRegistros registros."
$saidaContratos | Group-Object { $_.categoria } | ForEach-Object { Write-Host ("  {0}: {1}" -f $_.Name, $_.Count) }
