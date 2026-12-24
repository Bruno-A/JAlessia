# Copie tous les GLB exportes de assets/models vers app/public/assets/models.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$srcDir = Join-Path $root 'assets\models'
$dstDir = Join-Path $root 'app\public\assets\models'
New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
$files = Get-ChildItem -LiteralPath $srcDir -Filter '*.glb'
if (-not $files) { throw "Aucun GLB dans $srcDir" }
foreach ($file in $files) {
  Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $dstDir $file.Name) -Force
  Write-Host "synchronise : $($file.Name)"
}
