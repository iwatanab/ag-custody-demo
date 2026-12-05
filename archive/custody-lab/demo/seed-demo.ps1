<#
.SYNOPSIS
  Seeds the low-carbon corn demo on a closed AT Protocol network.

.DESCRIPTION
  Reads demo-plan.txt, which lists the accounts and every statement of the
  storyline. For each account the script creates it, or signs in when it
  already exists. It then removes the records an earlier run left behind and
  publishes each statement, in order, from the repo of the account that signs
  it. References between statements are filled in as the records are created.

  The plan file is the source of truth. This script only signs in and posts.

.EXAMPLE
  .\seed-demo.ps1 -Password 'pick-a-demo-password'

.EXAMPLE
  .\seed-demo.ps1 -Password 'x' -DryRun
  Checks the plan and prints the first request without contacting the PDS.
#>
param(
  [string]$Pds = 'https://pds.marnalun.com',
  [Parameter(Mandatory = $true)][string]$Password,
  [string]$PlanPath = (Join-Path $PSScriptRoot 'demo-plan.txt'),
  [string]$StatePath = (Join-Path $PSScriptRoot 'demo-state.json'),
  [string]$EmailDomain = 'marnalun.com',
  [switch]$DryRun,
  [switch]$KeepExisting
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Pds = $Pds.TrimEnd('/')
$Invariant = [System.Globalization.CultureInfo]::InvariantCulture

# ---------------------------------------------------------------------------
# One helper for every call to the PDS. The body is sent as UTF-8 bytes so the
# JSON arrives exactly as written.
# ---------------------------------------------------------------------------
function Invoke-Xrpc {
  param(
    [Parameter(Mandatory = $true)][string]$Method,
    [Parameter(Mandatory = $true)][string]$Nsid,
    [string]$Query = '',
    [string]$Json = '',
    [string]$Token = ''
  )
  $uri = $Pds + '/xrpc/' + $Nsid
  if ($Query) { $uri = $uri + '?' + $Query }
  $headers = @{}
  if ($Token) { $headers['Authorization'] = 'Bearer ' + $Token }
  $call = @{ Method = $Method; Uri = $uri; Headers = $headers; UseBasicParsing = $true }
  if ($Json) {
    $call['ContentType'] = 'application/json; charset=utf-8'
    $call['Body'] = [System.Text.Encoding]::UTF8.GetBytes($Json)
  }
  try {
    return Invoke-RestMethod @call
  }
  catch {
    $detail = ''
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
      $detail = $_.ErrorDetails.Message
    }
    elseif ($_.Exception.Response) {
      try {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $detail = $reader.ReadToEnd()
      }
      catch { $detail = '' }
    }
    throw ('{0} {1} failed. {2} {3}' -f $Method, $Nsid, $_.Exception.Message, $detail)
  }
}

# ---------------------------------------------------------------------------
# Step 1. Read the plan: the cast (@@ lines) and the statements (### blocks).
# ---------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath $PlanPath)) { throw ('Plan file not found: ' + $PlanPath) }
$cast = New-Object System.Collections.ArrayList
$steps = New-Object System.Collections.ArrayList
$current = $null
foreach ($line in (Get-Content -LiteralPath $PlanPath -Encoding UTF8)) {
  if ($line.StartsWith('### ')) {
    if ($current) { [void]$steps.Add($current); $current = $null }
    $parts = $line.Substring(4) -split ' \| ', 3
    if ($parts.Count -lt 3) { throw ('Bad statement header in plan: ' + $line) }
    $current = @{ key = $parts[0].Trim(); actor = $parts[1].Trim(); title = $parts[2].Trim(); text = New-Object System.Text.StringBuilder }
  }
  elseif ($line.StartsWith('@@ ')) {
    if ($current) { [void]$steps.Add($current); $current = $null }
    $parts = $line.Substring(3) -split ' \| ', 3
    if ($parts.Count -lt 3) { throw ('Bad account line in plan: ' + $line) }
    [void]$cast.Add(@{ key = $parts[0].Trim(); prefix = $parts[1].Trim(); about = $parts[2].Trim() })
  }
  elseif ($line.StartsWith('#')) {
    if ($current) { [void]$steps.Add($current); $current = $null }
  }
  elseif ($current) {
    [void]$current.text.AppendLine($line)
  }
}
if ($current) { [void]$steps.Add($current) }

$collections = New-Object System.Collections.ArrayList
foreach ($step in $steps) {
  $step.body = $step.text.ToString().Trim()
  $step.collection = [regex]::Match($step.body, '"collection":\s*"([^"]+)"').Groups[1].Value
  if (-not $step.collection) { throw ('Statement ' + $step.key + ' has no collection') }
  if (-not $collections.Contains($step.collection)) { [void]$collections.Add($step.collection) }
}
Write-Host ('Plan: {0} accounts, {1} statements, {2} record types' -f $cast.Count, $steps.Count, $collections.Count)

# ---------------------------------------------------------------------------
# Step 2. One account per cast entry. Create it, or sign in if it exists.
# ---------------------------------------------------------------------------
$domain = '.example.test'
if (-not $DryRun) {
  $server = Invoke-Xrpc -Method 'Get' -Nsid 'com.atproto.server.describeServer'
  $domain = @($server.availableUserDomains)[0]
  Write-Host ('PDS {0} hands out handles under {1}' -f $Pds, $domain)
}

$actors = @{}
foreach ($member in $cast) {
  $handle = $member.prefix + $domain
  if ($DryRun) {
    $actors[$member.key] = @{ handle = $handle; did = 'did:plc:dryrun' + $member.key.ToLower(); token = ''; created = $false }
    continue
  }
  $createJson = @{ handle = $handle; email = ('demo-' + $member.prefix + '@' + $EmailDomain); password = $Password } | ConvertTo-Json -Compress
  $loginJson = @{ identifier = $handle; password = $Password } | ConvertTo-Json -Compress
  $session = $null
  $created = $false
  $createError = ''
  try {
    $session = Invoke-Xrpc -Method 'Post' -Nsid 'com.atproto.server.createAccount' -Json $createJson
    $created = $true
  }
  catch {
    $createError = $_.Exception.Message
  }
  if (-not $session) {
    try {
      $session = Invoke-Xrpc -Method 'Post' -Nsid 'com.atproto.server.createSession' -Json $loginJson
    }
    catch {
      throw ("Could not create or sign in to {0}.`n  Create said: {1}`n  Sign-in said: {2}" -f $handle, $createError, $_.Exception.Message)
    }
  }
  $actors[$member.key] = @{ handle = $handle; did = $session.did; token = $session.accessJwt; created = $created }
  $verb = 'signed in'
  if ($created) { $verb = 'created  ' }
  Write-Host ('  {0} {1,-34} {2}' -f $verb, $handle, $session.did)
}

# ---------------------------------------------------------------------------
# Step 3. Remove what an earlier run left behind, so a re-run starts clean.
# Only the demo accounts and only the record types named in the plan.
# ---------------------------------------------------------------------------
if (-not $DryRun -and -not $KeepExisting) {
  $deleted = 0
  foreach ($member in $cast) {
    $actor = $actors[$member.key]
    foreach ($collection in $collections) {
      while ($true) {
        $page = Invoke-Xrpc -Method 'Get' -Nsid 'com.atproto.repo.listRecords' -Query ('repo=' + $actor.did + '&collection=' + $collection + '&limit=100')
        if (-not $page.records) { break }
        foreach ($record in $page.records) {
          $rkey = ($record.uri -split '/')[-1]
          $deleteJson = @{ repo = $actor.did; collection = $collection; rkey = $rkey } | ConvertTo-Json -Compress
          [void](Invoke-Xrpc -Method 'Post' -Nsid 'com.atproto.repo.deleteRecord' -Json $deleteJson -Token $actor.token)
          $deleted++
        }
      }
    }
  }
  Write-Host ('Removed {0} records from earlier runs' -f $deleted)
}

# ---------------------------------------------------------------------------
# Step 4. Publish each statement from the repo of the account that signs it.
# ---------------------------------------------------------------------------
$refs = @{}

function Expand-Placeholders {
  param([string]$Text)
  $t = $Text
  foreach ($key in ($refs.Keys | Sort-Object -Property Length -Descending)) {
    $ref = $refs[$key]
    $plain = '{"uri":"' + $ref.uri + '","cid":"' + $ref.cid + '"}'
    $typed = '{"$type":"com.atproto.repo.strongRef","uri":"' + $ref.uri + '","cid":"' + $ref.cid + '"}'
    $t = $t.Replace('"@ref:' + $key + '"', $plain)
    $t = $t.Replace('"@tref:' + $key + '"', $typed)
  }
  foreach ($key in ($actors.Keys | Sort-Object -Property Length -Descending)) {
    $t = $t.Replace('@did:' + $key, $actors[$key].did)
    $t = $t.Replace('@handle:' + $key, $actors[$key].handle)
  }
  $t = $t.Replace('@now', (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", $Invariant))
  $left = [regex]::Match($t, '@(ref|tref|did|handle|now)[^"\s]*')
  if ($left.Success) { throw ('Unresolved placeholder ' + $left.Value) }
  return $t
}

$number = 0
foreach ($step in $steps) {
  $number++
  $actor = $actors[$step.actor]
  if (-not $actor) { throw ('Statement ' + $step.key + ' names an unknown account: ' + $step.actor) }
  $filled = Expand-Placeholders -Text $step.body
  if (-not $filled.StartsWith('{')) { throw ('Statement ' + $step.key + ' is not a JSON object') }
  $json = '{"repo":"' + $actor.did + '",' + $filled.Substring(1)

  if ($DryRun) {
    [void]($json | ConvertFrom-Json)
    $refs[$step.key] = @{ uri = ('at://' + $actor.did + '/' + $step.collection + '/dryrun' + $number); cid = ('bafydryrun' + $number); collection = $step.collection; actor = $step.actor }
    if ($number -eq 1) { Write-Host 'First request body:'; Write-Host $json }
  }
  else {
    $out = Invoke-Xrpc -Method 'Post' -Nsid 'com.atproto.repo.createRecord' -Json $json -Token $actor.token
    $refs[$step.key] = @{ uri = $out.uri; cid = $out.cid; collection = $step.collection; actor = $step.actor }
  }
  Write-Host ('[{0,2}/{1}] {2,-11} {3}' -f $number, $steps.Count, $step.actor, $step.title)
}

if ($DryRun) {
  Write-Host ''
  Write-Host ('Dry run finished. All {0} statements expand to valid JSON. Nothing was sent.' -f $steps.Count)
  return
}

# ---------------------------------------------------------------------------
# Step 5. Save who is who and where every record lives. No secrets are saved.
# ---------------------------------------------------------------------------
$state = [ordered]@{ pds = $Pds; seededAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", $Invariant); actors = [ordered]@{}; records = [ordered]@{} }
foreach ($member in $cast) {
  $actor = $actors[$member.key]
  $state.actors[$member.key] = [ordered]@{ handle = $actor.handle; did = $actor.did; about = $member.about }
}
foreach ($step in $steps) {
  $ref = $refs[$step.key]
  $state.records[$step.key] = [ordered]@{ uri = $ref.uri; cid = $ref.cid; collection = $ref.collection; actor = $ref.actor }
}
$StatePath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($StatePath)
[System.IO.File]::WriteAllText($StatePath, ($state | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))

Write-Host ''
Write-Host ('Done. {0} records published by {1} accounts.' -f $steps.Count, $cast.Count)
Write-Host ('State saved to ' + $StatePath)
Write-Host 'Next: .\ledger.ps1'
