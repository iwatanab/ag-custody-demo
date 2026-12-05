<#
.SYNOPSIS
  Edits one published record so you can watch the seals on it break.

.DESCRIPTION
  By default this signs in as the data agent and changes the carbon-intensity
  score of Field A. The edit succeeds: the agent owns that record. What the
  agent cannot change is the verifier's statement and the registry's issuance,
  which both point at the old version by content hash.

  Run ledger.ps1 afterwards. It reports two broken seals.
  Run seed-demo.ps1 again to put everything back.

.EXAMPLE
  .\break-a-seal.ps1 -Password 'the-demo-password'
#>
param(
  [string]$Pds = 'https://pds.marnalun.com',
  [Parameter(Mandatory = $true)][string]$Password,
  [string]$StatePath = (Join-Path $PSScriptRoot 'demo-state.json'),
  [string]$Key = 'farmA.ci',
  [string]$NewValue = '3900'
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Pds = $Pds.TrimEnd('/')
if (-not (Test-Path -LiteralPath $StatePath)) { throw ('State file not found: ' + $StatePath + '. Run seed-demo.ps1 first.') }

$state = Get-Content -LiteralPath $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
$entry = $state.records.PSObject.Properties[$Key]
if (-not $entry) { throw ('No record named ' + $Key + ' in the state file') }
$target = $entry.Value
$owner = $state.actors.PSObject.Properties[$target.actor].Value
$parts = $target.uri -split '/'
$collection = $parts[3]
$rkey = $parts[4]

$loginJson = @{ identifier = $owner.handle; password = $Password } | ConvertTo-Json -Compress
$session = Invoke-RestMethod -Method Post -Uri ($Pds + '/xrpc/com.atproto.server.createSession') -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($loginJson)) -UseBasicParsing

$current = Invoke-RestMethod -Method Get -Uri ($Pds + '/xrpc/com.atproto.repo.getRecord?repo=' + $owner.did + '&collection=' + $collection + '&rkey=' + $rkey) -UseBasicParsing
$oldValue = $current.value.value
$current.value.value = $NewValue

$putJson = @{ repo = $owner.did; collection = $collection; rkey = $rkey; record = $current.value } | ConvertTo-Json -Compress -Depth 20
$headers = @{ Authorization = ('Bearer ' + $session.accessJwt) }
$result = Invoke-RestMethod -Method Post -Uri ($Pds + '/xrpc/com.atproto.repo.putRecord') -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($putJson)) -UseBasicParsing

Write-Host ('{0} changed {1} from {2} to {3}' -f $owner.handle, $Key, $oldValue, $NewValue)
Write-Host ('  old version  ' + $current.cid)
Write-Host ('  new version  ' + $result.cid)
Write-Host 'The record changed. Every statement that pointed at the old version still points at the old version.'
Write-Host 'Next: .\ledger.ps1'
