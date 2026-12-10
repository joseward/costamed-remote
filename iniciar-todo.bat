@echo off
setlocal
if not exist "%~dp0desktop-app\native\InputHelper.exe" (
    echo Compilando helper nativo de Windows...
    powershell -ExecutionPolicy Bypass -File "%~dp0desktop-app\native\build-helper.ps1"
)
echo Iniciando Costamed Remote (Servidor + Aplicacion)...
start "Costamed Remote - Servidor" /D "%~dp0signaling-server" cmd /k node server.js
timeout /t 2 /nobreak >nul
start "Costamed Remote - App" /D "%~dp0desktop-app" /min cmd /c npm start
