$ErrorActionPreference = "Stop"
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    $csc = "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
if (-not (Test-Path $csc)) {
    throw "No se encontro csc.exe (.NET Framework 4.x)."
}
$src = Join-Path $PSScriptRoot "InputHelper.cs"
$out = Join-Path $PSScriptRoot "InputHelper.exe"
& $csc /nologo /optimize+ /target:exe /out:$out $src
if ($LASTEXITCODE -ne 0) {
    throw "Error compilando InputHelper.cs"
}
Write-Host "Compilado correctamente: $out"

# Sign InputHelper.exe automatically if local Code Signing certificate exists
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$pfxPath = Join-Path $repoRoot "certs\costamed-codesign.pfx"
$pwPath  = Join-Path $repoRoot "certs\codesign.password.txt"

if ((Test-Path $pfxPath) -and (Test-Path $pwPath)) {
    $pwPlain = (Get-Content -Path $pwPath -Raw).Trim()
    $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2(
        $pfxPath,
        $pwPlain,
        [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable
    )
    $sig = Set-AuthenticodeSignature -FilePath $out -Certificate $cert -HashAlgorithm SHA256 -TimestampServer "http://timestamp.digicert.com"
    if ($sig.Status -eq "HashMismatch") {
        throw "Error firmando InputHelper.exe"
    }
    Write-Host "InputHelper.exe firmado por:" $cert.Subject
}
