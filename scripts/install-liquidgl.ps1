# Installs liquidGL into this project and keeps a reference clone on the Desktop.
# Run from the project root:  powershell -ExecutionPolicy Bypass -File scripts/install-liquidgl.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

npm install liquid-gl@^3.0.0
Copy-Item node_modules/liquid-gl/liquidGL.js js/vendor/liquid-gl.js -Force
Write-Host 'Vendored js/vendor/liquid-gl.js'

$desk = [Environment]::GetFolderPath('Desktop')
$ref = Join-Path $desk 'liquidGL'
if (Test-Path $ref) { git -C $ref pull --ff-only } else { git clone https://github.com/naughtyduk/liquidGL $ref }
Write-Host "Reference clone: $ref"
Write-Host 'Mark any element with data-liquid-glass; see js/services/liquidGlass.js'
