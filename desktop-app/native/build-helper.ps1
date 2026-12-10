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
