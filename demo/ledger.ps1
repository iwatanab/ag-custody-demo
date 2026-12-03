<#
.SYNOPSIS
  Folds the published statements into a ledger: status per origin, balances
  per holder, and every flag an auditor would raise.

.DESCRIPTION
  Nothing here is stored anywhere. Status, balances and flags are computed
  from the signed records each time the script runs. Anyone who can read the
  records can run the same computation and must get the same answer.

  -Source index  reads from Hyperindex (the default).
  -Source pds    reads each demo repo straight from the PDS, using the
                 demo-state.json that seed-demo.ps1 wrote.

  When demo-state.json is present the report covers the demo accounts only.
  Use -All to report every field-season the index holds.

.EXAMPLE
  .\ledger.ps1

.EXAMPLE
  .\ledger.ps1 -Source pds

.EXAMPLE
  .\ledger.ps1 -PrivatePath .\private
  Also checks each private file against the hash published on the network.

.EXAMPLE
  .\ledger.ps1 -All
  Reports every field-season the index holds, not only the demo accounts.
#>
param(
  [string]$Index = 'https://index.marnalun.com',
  [string]$Pds = 'https://pds.marnalun.com',
  [ValidateSet('index', 'pds')][string]$Source = 'index',
  [string]$StatePath = (Join-Path $PSScriptRoot 'demo-state.json'),
  [string]$PrivatePath = '',
  [switch]$All
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Index = $Index.TrimEnd('/')
$Pds = $Pds.TrimEnd('/')
$Invariant = [System.Globalization.CultureInfo]::InvariantCulture

$types = [ordered]@{
  activity       = 'org.hypercerts.claim.activity'
  feature        = 'org.hypercerts.entity.feature'
  location       = 'app.certified.location'
  measurement    = 'org.hypercerts.context.measurement'
  evaluation     = 'org.hypercerts.context.evaluation'
  ack            = 'org.hypercerts.context.acknowledgement'
  award          = 'app.certified.badge.award'
  issuance       = 'com.marnalun.custody.issuance'
  transfer       = 'com.marnalun.custody.transfer'
  transformation = 'com.marnalun.custody.transformation'
  retirement     = 'com.marnalun.custody.retirement'
}

function ConvertTo-Number {
  param([string]$Text)
  return [decimal]::Parse($Text, [System.Globalization.NumberStyles]::Float, $Invariant)
}
function Format-Number {
  param([decimal]$Value)
  return $Value.ToString('N0', $Invariant)
}
function ConvertTo-Utc {
  param([string]$Text)
  return [System.DateTimeOffset]::Parse($Text, $Invariant).UtcDateTime
}
function Get-Day {
  param([string]$Text)
  if (-not $Text) { return '?' }
  return $Text.Substring(0, 10)
}

# ---------------------------------------------------------------------------
# Step 1. Load every record of the eleven types.
# ---------------------------------------------------------------------------
$recs = @{}
$byUri = @{}
$handles = @{}
foreach ($name in $types.Keys) { $recs[$name] = New-Object System.Collections.ArrayList }

# The state file is optional. It names the demo accounts and their handles.
$demoDids = @{}
if (Test-Path -LiteralPath $StatePath) {
  $state = Get-Content -LiteralPath $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($entry in $state.actors.PSObject.Properties) {
    $demoDids[$entry.Value.did] = $true
    $handles[$entry.Value.did] = $entry.Value.handle
  }
}

function Add-Record {
  param([string]$Name, [string]$Uri, [string]$Cid, $Value)
  if ($Value -is [string]) { $Value = $Value | ConvertFrom-Json }
  $record = New-Object PSObject -Property @{ uri = $Uri; cid = $Cid; did = ($Uri -split '/')[2]; v = $Value }
  [void]$recs[$Name].Add($record)
  $byUri[$Uri] = $record
}

if ($Source -eq 'index') {
  $query = 'query($c: String!, $a: String) { records(collection: $c, first: 200, after: $a) { edges { node { uri cid value } } pageInfo { hasNextPage endCursor } } }'
  foreach ($name in $types.Keys) {
    $after = $null
    while ($true) {
      $body = @{ query = $query; variables = @{ c = $types[$name]; a = $after } } | ConvertTo-Json -Compress -Depth 5
      $result = Invoke-RestMethod -Method Post -Uri ($Index + '/graphql') -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -UseBasicParsing
      if ($result.errors) { throw ('The index refused the query for ' + $types[$name] + ': ' + ($result.errors | ConvertTo-Json -Compress -Depth 5)) }
      foreach ($edge in $result.data.records.edges) {
        Add-Record -Name $name -Uri $edge.node.uri -Cid $edge.node.cid -Value $edge.node.value
      }
      if (-not $result.data.records.pageInfo.hasNextPage) { break }
      $after = $result.data.records.pageInfo.endCursor
    }
  }
  Write-Host ('Read from the index at ' + $Index)
}
else {
  if ($demoDids.Count -eq 0) { throw ('State file not found: ' + $StatePath + '. Run seed-demo.ps1 first, or use -Source index.') }
  foreach ($did in @($demoDids.Keys)) {
    foreach ($name in $types.Keys) {
      $cursor = ''
      while ($true) {
        $uri = $Pds + '/xrpc/com.atproto.repo.listRecords?repo=' + $did + '&collection=' + $types[$name] + '&limit=100'
        if ($cursor) { $uri = $uri + '&cursor=' + $cursor }
        $page = Invoke-RestMethod -Method Get -Uri $uri -UseBasicParsing
        if (-not $page.records) { break }
        foreach ($item in $page.records) {
          Add-Record -Name $name -Uri $item.uri -Cid $item.cid -Value $item.value
        }
        if (-not $page.cursor) { break }
        $cursor = $page.cursor
      }
    }
  }
  Write-Host ('Read from the repos on ' + $Pds)
}

$total = 0
foreach ($name in $types.Keys) { $total = $total + $recs[$name].Count }
Write-Host ('{0} records loaded' -f $total)
if ($demoDids.Count -gt 0 -and -not $All) { Write-Host 'Reporting the demo accounts from demo-state.json. Use -All for every repo the index holds.' }
if ($recs['activity'].Count -eq 0) {
  Write-Host 'No field-seasons found. If you just seeded, give the index a few seconds, or run with -Source pds.' -ForegroundColor Yellow
  return
}

# Handles make the report readable. They are looked up; they prove nothing.
function Get-Name {
  param([string]$Did)
  if (-not $handles.ContainsKey($Did)) {
    $handles[$Did] = $Did
    try {
      $repo = Invoke-RestMethod -Method Get -Uri ($Pds + '/xrpc/com.atproto.repo.describeRepo?repo=' + $Did) -UseBasicParsing
      if ($repo.handle) { $handles[$Did] = $repo.handle }
    }
    catch { $handles[$Did] = $Did }
  }
  return $handles[$Did]
}

# ---------------------------------------------------------------------------
# Step 2. Index the acknowledgements by the record they answer.
# ---------------------------------------------------------------------------
$acks = @{}
foreach ($ack in $recs['ack']) {
  $subject = $ack.v.subject.uri
  if (-not $subject) { continue }
  if (-not $acks.ContainsKey($subject)) { $acks[$subject] = New-Object System.Collections.ArrayList }
  [void]$acks[$subject].Add($ack)
}
function Find-Ack {
  param([string]$Uri, [string]$Did)
  if (-not $acks.ContainsKey($Uri)) { return $null }
  foreach ($candidate in $acks[$Uri]) {
    if ($candidate.did -eq $Did) { return $candidate }
  }
  return $null
}

# ---------------------------------------------------------------------------
# Step 3. One origin per field-season. Everything else is joined to it.
# ---------------------------------------------------------------------------
$origins = New-Object System.Collections.ArrayList
$originByUri = @{}
$limitToDemo = ($demoDids.Count -gt 0) -and (-not $All)
foreach ($activity in $recs['activity']) {
  if ($limitToDemo -and -not $demoDids.ContainsKey($activity.did)) { continue }
  $origin = @{ uri = $activity.uri; title = $activity.v.title; act = $activity; cell = $null; field = $null; award = $null; conflict = $null; harvest = $null; score = $null; verification = $null; issuance = $null }

  $locationUri = $null
  foreach ($loc in $activity.v.locations) { if (-not $locationUri) { $locationUri = $loc.uri } }
  if ($locationUri -and $byUri.ContainsKey($locationUri)) {
    $place = $byUri[$locationUri]
    if ($place.v.locationType -eq 'h3') { $origin.cell = $place.v.location.string }
  }
  foreach ($feature in $recs['feature']) {
    if ($feature.did -ne $activity.did) { continue }
    foreach ($loc in $feature.v.locations) { if ($loc.uri -eq $locationUri) { $origin.field = $feature } }
  }
  if ($origin.field) {
    foreach ($award in $recs['award']) { if ($award.v.subject.uri -eq $origin.field.uri) { $origin.award = $award } }
    foreach ($evaluation in $recs['evaluation']) { if ($evaluation.v.subject.uri -eq $origin.field.uri) { $origin.conflict = $evaluation } }
  }
  foreach ($measurement in $recs['measurement']) {
    $about = $false
    foreach ($subject in $measurement.v.subjects) { if ($subject.uri -eq $activity.uri) { $about = $true } }
    if (-not $about) { continue }
    if ($measurement.v.metric -eq 'harvested quantity' -and $measurement.did -eq $activity.did) { $origin.harvest = $measurement }
    if ($measurement.v.metric -eq 'carbon intensity') { $origin.score = $measurement }
  }
  foreach ($evaluation in $recs['evaluation']) { if ($evaluation.v.subject.uri -eq $activity.uri) { $origin.verification = $evaluation } }
  foreach ($issuance in $recs['issuance']) { if ($issuance.v.subject.uri -eq $activity.uri) { $origin.issuance = $issuance } }

  [void]$origins.Add($origin)
  $originByUri[$origin.uri] = $origin
}

# ---------------------------------------------------------------------------
# Step 4. Balances. What a holder received, passed on and used up, per origin.
# ---------------------------------------------------------------------------
$balances = @{}
function Get-Balance {
  param([string]$Did, [string]$OriginUri)
  $key = $Did + '|' + $OriginUri
  if (-not $balances.ContainsKey($key)) {
    $balances[$key] = @{ did = $Did; origin = $OriginUri; inbound = [decimal]0; outbound = [decimal]0; retired = [decimal]0 }
  }
  return $balances[$key]
}

foreach ($origin in $origins) {
  if ($origin.harvest) {
    $line = Get-Balance -Did $origin.act.did -OriginUri $origin.uri
    $line.inbound = $line.inbound + (ConvertTo-Number -Text $origin.harvest.v.value)
  }
}

foreach ($transfer in $recs['transfer']) {
  $receipt = Find-Ack -Uri $transfer.uri -Did $transfer.v.to
  foreach ($allocation in $transfer.v.allocations) {
    if (-not $allocation.origin.uri) { continue }
    $quantity = ConvertTo-Number -Text $allocation.quantity.value
    if ($receipt -and $receipt.v.acknowledged -eq $false) { continue }
    $giver = Get-Balance -Did $transfer.did -OriginUri $allocation.origin.uri
    $giver.outbound = $giver.outbound + $quantity
    if ($receipt -and $receipt.v.acknowledged -eq $true) {
      $taker = Get-Balance -Did $transfer.v.to -OriginUri $allocation.origin.uri
      $taker.inbound = $taker.inbound + $quantity
    }
  }
}

$retirements = @{}
foreach ($retirement in $recs['retirement']) {
  foreach ($allocation in $retirement.v.allocations) {
    $originUri = $allocation.origin.uri
    if (-not $originUri) { continue }
    $quantity = ConvertTo-Number -Text $allocation.quantity.value
    $witness = $null
    if ($originByUri.ContainsKey($originUri) -and $originByUri[$originUri].issuance) {
      $witness = Find-Ack -Uri $retirement.uri -Did $originByUri[$originUri].issuance.did
    }
    $status = 'pending'
    $reason = ''
    if ($witness) {
      $reason = $witness.v.comment
      if ($witness.v.acknowledged -eq $true) { $status = 'witnessed' } else { $status = 'rejected' }
    }
    if (-not $retirements.ContainsKey($originUri)) { $retirements[$originUri] = New-Object System.Collections.ArrayList }
    [void]$retirements[$originUri].Add(@{ did = $retirement.did; regime = $retirement.v.regime; quantity = $quantity; status = $status; reason = $reason })
    if ($status -ne 'rejected') {
      $holder = Get-Balance -Did $retirement.did -OriginUri $originUri
      $holder.retired = $holder.retired + $quantity
    }
  }
}

# ---------------------------------------------------------------------------
# Step 5. Report. Status is derived from which signed statements exist.
# ---------------------------------------------------------------------------
$flags = New-Object System.Collections.ArrayList
$now = (Get-Date).ToUniversalTime()

Write-Host ''
Write-Host 'ORIGINS' -ForegroundColor Cyan
foreach ($origin in ($origins | Sort-Object -Property { $_.title })) {
  $activity = $origin.act
  Write-Host ''
  Write-Host ('  {0}   [{1}]' -f $origin.title, (Get-Name -Did $activity.did))
  Write-Host ('    period        {0} -> {1}    public cell {2}' -f (Get-Day -Text $activity.v.startDate), (Get-Day -Text $activity.v.endDate), $origin.cell)

  if ($origin.award) {
    Write-Host ('    exclusivity   awarded by {0}, valid {1} -> {2}' -f (Get-Name -Did $origin.award.did), (Get-Day -Text $origin.award.v.validFrom), (Get-Day -Text $origin.award.v.validUntil))
  }
  elseif ($origin.conflict) {
    Write-Host ('    exclusivity   CONFLICT reported by {0}' -f (Get-Name -Did $origin.conflict.did)) -ForegroundColor Yellow
    [void]$flags.Add(('Conflict: "{0}". {1}: {2}' -f $origin.title, (Get-Name -Did $origin.conflict.did), $origin.conflict.v.summary))
  }
  else {
    Write-Host '    exclusivity   none'
  }

  if ($origin.harvest) {
    Write-Host ('    harvest       {0} {1}' -f (Format-Number -Value (ConvertTo-Number -Text $origin.harvest.v.value)), $origin.harvest.v.unit)
  }
  if ($origin.score) {
    Write-Host ('    score         {0} {1} ({2}) by {3}' -f $origin.score.v.value, $origin.score.v.unit, $origin.score.v.methodType, (Get-Name -Did $origin.score.did))
  }

  if ($origin.verification) {
    $verification = $origin.verification
    $accreditor = $null
    foreach ($award in $recs['award']) {
      if ($award.v.subject.did -ne $verification.did) { continue }
      $started = (-not $award.v.validFrom) -or ((ConvertTo-Utc -Text $award.v.validFrom) -le $now)
      $notEnded = (-not $award.v.validUntil) -or ((ConvertTo-Utc -Text $award.v.validUntil) -ge $now)
      if ($started -and $notEnded) { $accreditor = $award }
    }
    $broken = 0
    foreach ($sealed in $verification.v.measurements) {
      $live = $null
      if ($sealed.uri -and $byUri.ContainsKey($sealed.uri)) { $live = $byUri[$sealed.uri] }
      if ((-not $live) -or ($live.cid -ne $sealed.cid)) { $broken++ }
    }
    $trust = 'NOT accredited'
    if ($accreditor) { $trust = 'accredited by ' + (Get-Name -Did $accreditor.did) }
    $seals = 'seals intact'
    if ($broken -gt 0) { $seals = ('{0} SEAL(S) BROKEN' -f $broken) }
    Write-Host ('    verification  by {0} ({1}), {2}' -f (Get-Name -Did $verification.did), $trust, $seals)
    if (-not $accreditor) { [void]$flags.Add(('Unaccredited verifier: {0} on "{1}"' -f (Get-Name -Did $verification.did), $origin.title)) }
    if ($broken -gt 0) { [void]$flags.Add(('Broken seal: the verification of "{0}" no longer matches {1} measurement(s)' -f $origin.title, $broken)) }
  }

  $issued = [decimal]0
  if ($origin.issuance) {
    $issuance = $origin.issuance
    $issued = ConvertTo-Number -Text $issuance.v.quantity.value
    $stale = New-Object System.Collections.ArrayList
    if ($issuance.v.subject -and $issuance.v.subject.cid -ne $activity.cid) { [void]$stale.Add('subject') }
    if ($issuance.v.attribute -and ((-not $origin.score) -or $issuance.v.attribute.cid -ne $origin.score.cid)) { [void]$stale.Add('attribute') }
    if ($issuance.v.verification -and ((-not $origin.verification) -or $issuance.v.verification.cid -ne $origin.verification.cid)) { [void]$stale.Add('verification') }
    if ($issuance.v.exclusivity -and ((-not $origin.award) -or $issuance.v.exclusivity.cid -ne $origin.award.cid)) { [void]$stale.Add('exclusivity') }
    $note = ''
    if ($stale.Count -gt 0) {
      $note = ', SEAL BROKEN: ' + ($stale -join ', ')
      [void]$flags.Add(('Broken seal: the issuance for "{0}" no longer matches its {1}' -f $origin.title, ($stale -join ', ')))
    }
    Write-Host ('    issued        {0} {1} by {2}, serial {3}{4}' -f (Format-Number -Value $issued), $issuance.v.quantity.unit, (Get-Name -Did $issuance.did), $issuance.v.serial, $note)
  }

  $witnessed = [decimal]0
  if ($retirements.ContainsKey($origin.uri)) {
    foreach ($entry in $retirements[$origin.uri]) {
      $label = 'pending '
      if ($entry.status -eq 'witnessed') { $label = 'retired '; $witnessed = $witnessed + $entry.quantity }
      if ($entry.status -eq 'rejected') {
        $label = 'rejected'
        [void]$flags.Add(('Rejected retirement: {0} tried to retire {1} bu of "{2}" under {3}. Registry: {4}' -f (Get-Name -Did $entry.did), (Format-Number -Value $entry.quantity), $origin.title, $entry.regime, $entry.reason))
      }
      Write-Host ('    {0}      {1} bu under {2} by {3}' -f $label, (Format-Number -Value $entry.quantity), $entry.regime, (Get-Name -Did $entry.did))
    }
  }
  if ($origin.issuance) {
    Write-Host ('    outstanding   {0} bu' -f (Format-Number -Value ($issued - $witnessed)))
    if ($witnessed -gt $issued) { [void]$flags.Add(('Over-retired: "{0}" has {1} bu retired against {2} issued' -f $origin.title, (Format-Number -Value $witnessed), (Format-Number -Value $issued))) }
  }

  $status = 'retired'
  if (-not $origin.award) {
    if ($origin.conflict) { $status = 'encumbered (conflict)' } else { $status = 'unregistered' }
  }
  elseif (-not $origin.verification) { $status = 'registered' }
  elseif (-not $origin.issuance) { $status = 'verified' }
  elseif (($issued - $witnessed) -gt 0) { $status = 'issued' }
  Write-Host ('    STATUS        {0}' -f $status) -ForegroundColor Green
}

Write-Host ''
Write-Host 'CUSTODY BALANCES (per holder, per origin)' -ForegroundColor Cyan
Write-Host ('  {0,-34} {1,-10} {2,9} {3,9} {4,9} {5,9}' -f 'holder', 'origin', 'in', 'out', 'retired', 'balance')
$rows = New-Object System.Collections.ArrayList
foreach ($key in $balances.Keys) {
  $line = $balances[$key]
  $title = $line.origin
  if ($originByUri.ContainsKey($line.origin)) { $title = $originByUri[$line.origin].title }
  [void]$rows.Add((New-Object PSObject -Property @{ holder = (Get-Name -Did $line.did); title = $title; short = ($title -split ':')[0]; inbound = $line.inbound; outbound = $line.outbound; retired = $line.retired; balance = ($line.inbound - $line.outbound - $line.retired) }))
}
$sortKeys = @('title', 'holder')
foreach ($row in ($rows | Sort-Object -Property $sortKeys)) {
  $mark = ''
  if ($row.balance -lt 0) {
    $mark = '  <-- OVER-ALLOCATED'
    [void]$flags.Add(('Over-allocation: {0} passed on or retired {1} bu of "{2}" but received {3} (over by {4})' -f $row.holder, (Format-Number -Value ($row.outbound + $row.retired)), $row.title, (Format-Number -Value $row.inbound), (Format-Number -Value (-1 * $row.balance))))
  }
  Write-Host ('  {0,-34} {1,-10} {2,9} {3,9} {4,9} {5,9}{6}' -f $row.holder, $row.short, (Format-Number -Value $row.inbound), (Format-Number -Value $row.outbound), (Format-Number -Value $row.retired), (Format-Number -Value $row.balance), $mark)
}

# The public collision surface: two field-seasons in one coarse cell with
# overlapping periods. Anyone can see this much. Only a clearinghouse that
# holds the private boundaries can say whether the fields really overlap.
$cells = @{}
foreach ($origin in $origins) {
  if (-not $origin.cell) { continue }
  if (-not $cells.ContainsKey($origin.cell)) { $cells[$origin.cell] = New-Object System.Collections.ArrayList }
  [void]$cells[$origin.cell].Add($origin)
}
foreach ($cell in $cells.Keys) {
  $group = $cells[$cell]
  for ($i = 0; $i -lt $group.Count; $i++) {
    for ($j = $i + 1; $j -lt $group.Count; $j++) {
      $first = $group[$i].act.v
      $second = $group[$j].act.v
      if (-not ($first.startDate -and $first.endDate -and $second.startDate -and $second.endDate)) { continue }
      $overlap = ((ConvertTo-Utc -Text $first.startDate) -le (ConvertTo-Utc -Text $second.endDate)) -and ((ConvertTo-Utc -Text $second.startDate) -le (ConvertTo-Utc -Text $first.endDate))
      if ($overlap) {
        [void]$flags.Add(('Candidate collision: cell {0} holds "{1}" and "{2}" with overlapping periods. Only a clearinghouse that sees the boundaries can decide.' -f $cell, $first.title, $second.title))
      }
    }
  }
}

Write-Host ''
Write-Host 'FLAGS' -ForegroundColor Cyan
if ($flags.Count -eq 0) {
  Write-Host '  none'
}
else {
  $position = 0
  foreach ($flag in ($flags | Sort-Object)) {
    $position++
    Write-Host ('  {0}. {1}' -f $position, $flag) -ForegroundColor Yellow
  }
}

# ---------------------------------------------------------------------------
# Optional. Check private files against the hashes published on the network.
# A match proves the file is the one that was committed to, byte for byte.
# ---------------------------------------------------------------------------
if ($PrivatePath) {
  Write-Host ''
  Write-Host 'PRIVATE FILES AGAINST PUBLISHED HASHES' -ForegroundColor Cyan
  $sha = [System.Security.Cryptography.SHA256]::Create()
  foreach ($file in (Get-ChildItem -LiteralPath $PrivatePath -File | Sort-Object -Property Name)) {
    $digest = [Convert]::ToBase64String($sha.ComputeHash([System.IO.File]::ReadAllBytes($file.FullName))).TrimEnd('=').Replace('+', '-').Replace('/', '_')
    $needle = '/sha-256;' + $digest
    $found = ''
    foreach ($place in $recs['location']) {
      $pointer = $place.v.location.uri
      if ($pointer -and $pointer.EndsWith($needle)) { $found = $place.uri }
    }
    foreach ($measurement in $recs['measurement']) {
      foreach ($evidence in $measurement.v.evidenceURI) {
        if ($evidence -and $evidence.EndsWith($needle)) { $found = $measurement.uri }
      }
    }
    if ($found) {
      Write-Host ('  {0,-24} matches {1}' -f $file.Name, $found) -ForegroundColor Green
    }
    else {
      Write-Host ('  {0,-24} matches nothing published (hash {1})' -f $file.Name, $digest) -ForegroundColor Yellow
    }
  }
}
