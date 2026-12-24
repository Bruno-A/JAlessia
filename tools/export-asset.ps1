# Exporte un asset Sculta : eval strict -> GLB + preview PNG, puis copie le GLB dans l'app.
# Usage : pwsh -ExecutionPolicy Bypass -File tools/export-asset.ps1 -Name prop_crate
param([Parameter(Mandatory = $true)][string]$Name)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sculta = Join-Path $env:LOCALAPPDATA 'sculta\bin\sculta.exe'
if (-not (Test-Path -LiteralPath $sculta)) { throw "sculta.exe introuvable : $sculta" }

$src = Join-Path $root "assets\src-sculta\$Name.sculta"
if (-not (Test-Path -LiteralPath $src)) { throw "Source introuvable : $src" }

$glb = Join-Path $root "assets\models\$Name.glb"
$png = Join-Path $root "assets\previews\$Name.png"

& $sculta eval --strict --view iso --out $glb --render $png $src
if ($LASTEXITCODE -ne 0) { throw "sculta eval a echoue (code $LASTEXITCODE)" }

$pubDir = Join-Path $root 'app\public\assets\models'
New-Item -ItemType Directory -Force -Path $pubDir | Out-Null
Copy-Item -LiteralPath $glb -Destination (Join-Path $pubDir "$Name.glb") -Force

Write-Host "OK $Name -> $glb + $png (copie app/public/assets/models)"
