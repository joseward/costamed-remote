@echo off
title Costamed Remote
cd /d "%~dp0desktop-app"
if not exist "native\InputHelper.exe" (
    echo Compilando helper nativo de Windows...
    call npm run build:native
)
call npm start
