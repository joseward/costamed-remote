$ErrorActionPreference = "Stop"

$desktopDir = Split-Path -Parent $PSScriptRoot
$repoRoot   = Split-Path -Parent $desktopDir
$pfxPath    = Join-Path $repoRoot "certs\costamed-codesign.pfx"
$pwPath     = Join-Path $repoRoot "certs\codesign.password.txt"

Set-Location $desktopDir

# 1. Build and sign native Win32 InputHelper.exe
powershell -ExecutionPolicy Bypass -File "native\build-helper.ps1"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 2. Configure Authenticode Code Signing for electron-builder if local PFX exists
if ((Test-Path $pfxPath) -and (Test-Path $pwPath)) {
    $env:CSC_LINK = $pfxPath
    $env:CSC_KEY_PASSWORD = (Get-Content -Path $pwPath -Raw).Trim()
    Write-Host "Firma digital activa: $pfxPath"
} else {
    Write-Host "Aviso: No se encontro certs\costamed-codesign.pfx; compilando sin firma digital."
}

# 3. Package Windows NSIS installer
npx electron-builder --win --publish never
exit $LASTEXITCODE
