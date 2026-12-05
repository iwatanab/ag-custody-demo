<#
.SYNOPSIS
  Uploads the lexicon bundle to Hyperindex.

.DESCRIPTION
  Sends lexicon-bundle.zip (Hypercerts 2.1.0 plus the five com.marnalun.custody
  files) to the Hyperindex admin API. Hyperindex checks the whole set before it
  saves anything, so a bad file changes nothing.

  Hyperindex loads lexicons only when it starts. After this script succeeds,
  restart the Hyperindex service in Render.

.EXAMPLE
  .\upload-lexicons.ps1 -AdminKey 'your-admin-api-key'
#>
param(
  [string]$Index = 'https://index.marnalun.com',
  [Parameter(Mandatory = $true)][string]$AdminKey,
  [string]$AdminDid = 'did:plc:uhkaaabzr2jd3g4f4p2iqr2a',
  [string]$ZipPath = (Join-Path $PSScriptRoot 'lexicon-bundle.zip')
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Index = $Index.TrimEnd('/')
if (-not (Test-Path -LiteralPath $ZipPath)) { throw ('Bundle not found: ' + $ZipPath) }

$headers = @{ 'X-Admin-API-Key' = $AdminKey; 'X-User-DID' = $AdminDid }

function Invoke-Admin {
  param([string]$Query, [hashtable]$Variables = @{})
  $body = @{ query = $Query; variables = $Variables } | ConvertTo-Json -Compress -Depth 5
  try {
    return Invoke-RestMethod -Method Post -Uri ($Index + '/admin/graphql') -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -UseBasicParsing
  }
  catch {
    $detail = ''
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) { $detail = $_.ErrorDetails.Message }
    throw ('The admin API call failed. {0} {1}' -f $_.Exception.Message, $detail)
  }
}

$fullPath = (Resolve-Path -LiteralPath $ZipPath).Path
$zipBase64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($fullPath))
Write-Host ('Uploading {0} ({1:N0} bytes) to {2}' -f (Split-Path -Leaf $fullPath), (Get-Item -LiteralPath $fullPath).Length, $Index)

$result = Invoke-Admin -Query 'mutation($z: String!) { uploadLexicons(zipBase64: $z) }' -Variables @{ z = $zipBase64 }
if ($result.errors) {
  Write-Host 'Hyperindex refused the bundle. Nothing was saved.' -ForegroundColor Red
  Write-Host ($result.errors | ConvertTo-Json -Depth 6)
  return
}
Write-Host ('Hyperindex saved {0} lexicons.' -f $result.data.uploadLexicons) -ForegroundColor Green

$stats = Invoke-Admin -Query '{ statistics { lexiconCount recordCount actorCount } }'
if ($stats.data) {
  Write-Host ('Now holding {0} lexicons, {1} records, {2} actors.' -f $stats.data.statistics.lexiconCount, $stats.data.statistics.recordCount, $stats.data.statistics.actorCount)
}
Write-Host ''
Write-Host 'Restart the Hyperindex service in Render now. The new lexicons take effect only after a restart.' -ForegroundColor Yellow
