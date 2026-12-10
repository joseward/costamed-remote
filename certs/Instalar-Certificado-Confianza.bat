@echo off
title Costamed Remote - Instalar Certificado de Confianza
echo ============================================================
echo   Costamed Remote - Certificado de Editor de Confianza
echo   Fabricante: Ingeniero Jose Manuel Cruz Mendez (Costamed)
echo ============================================================
echo.

set "CER=%~dp0Costamed-Remote-Certificado.cer"
if not exist "%CER%" (
    echo ERROR: No se encontro Costamed-Remote-Certificado.cer en esta carpeta.
    pause
    exit /b 1
)

net session >nul 2>&1
if %errorlevel%==0 (
    echo Instalando certificado para TODOS los usuarios de este equipo...
    certutil -addstore -f "Root" "%CER%"
    certutil -addstore -f "TrustedPublisher" "%CER%"
) else (
    echo Instalando certificado para el usuario actual...
    echo ^(Si Windows muestra una ventana de confirmacion, haz clic en SI^)
    certutil -user -addstore "Root" "%CER%"
    certutil -user -addstore "TrustedPublisher" "%CER%"
)

echo.
echo Listo. Windows reconocera a "Ingeniero Jose Manuel Cruz Mendez" como editor de confianza.
pause
