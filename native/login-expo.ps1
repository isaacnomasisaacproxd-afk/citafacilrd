$ErrorActionPreference = 'Stop'

$appRoot = Split-Path -Parent $PSScriptRoot
$workRoot = Split-Path -Parent $appRoot
$workspaceRoot = Split-Path -Parent $workRoot
$localNodeDir = Join-Path $appRoot '.tools\node-v24.22.3-win-x64'

if (Test-Path -LiteralPath (Join-Path $localNodeDir 'npx.cmd')) {
  $env:PATH = "$localNodeDir;$env:PATH"
  $npxCommand = Join-Path $localNodeDir 'npx.cmd'
} else {
  $npx = Get-Command 'npx.cmd' -ErrorAction SilentlyContinue
  if (-not $npx) {
    throw 'Instala Node.js 22.13 o posterior y npm, o ejecuta este script desde el workspace de desarrollo de CitaFacilRD.'
  }
  $npxCommand = $npx.Source
}

# Keep EAS credentials and npm's temporary CLI cache local to this workspace.
$env:USERPROFILE = Join-Path $workspaceRoot '.expo-profile'
$env:APPDATA = Join-Path $workspaceRoot '.expo-profile\AppData\Roaming'
$env:LOCALAPPDATA = Join-Path $workspaceRoot '.expo-profile\AppData\Local'
$env:npm_config_cache = Join-Path $appRoot '.tools\npm-cache'
$env:npm_config_install_strategy = 'shallow'
$env:EXPO_NO_TELEMETRY = '1'

New-Item -ItemType Directory -Force -Path $env:APPDATA, $env:LOCALAPPDATA, $env:npm_config_cache | Out-Null
Set-Location $PSScriptRoot
& $npxCommand --yes eas-cli@latest login --browser
exit $LASTEXITCODE
