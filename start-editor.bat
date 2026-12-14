@echo off
title MZ UI Studio - Local Dev Server
cd /d "%~dp0"

echo ==================================================
echo   MZ UI Studio - Starting Local Dev Server
echo   Keep this window open while using the editor.
echo ==================================================
echo.

where npm >nul 2>&1
if errorlevel 1 goto NO_NPM

if exist "node_modules" goto START_SERVER
echo Installing dependencies with npm install ...
call npm install
if errorlevel 1 goto INSTALL_ERR

:START_SERVER
echo Starting Vite server and opening browser...
call npm run dev -- --open
echo.
echo Server stopped.
pause
exit /b 0

:NO_NPM
echo [ERROR] npm not found in PATH. Please install Node.js.
pause
exit /b 1

:INSTALL_ERR
echo [ERROR] npm install failed.
pause
exit /b 1
