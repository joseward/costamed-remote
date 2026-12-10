@echo off
title Costamed Remote - Servidor de Senalizacion
cd /d "%~dp0signaling-server"
echo Iniciando servidor de senalizacion de Costamed Remote...
node server.js
pause
