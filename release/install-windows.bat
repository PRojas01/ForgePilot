@echo off
setlocal enabledelayedexpansion
title ForgePilot v1.0.0 Installer
echo ========================================
echo  ForgePilot v1.0.0 Windows Installer
echo ========================================
echo.
echo Checking Node.js...
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
  echo ERROR: Node.js >= 18 not found.
  echo Download from: https://nodejs.org
  pause
  exit /b 1
)
node -e "process.exit(parseInt(process.version.slice(1))<18?1:0)"
if %ERRORLEVEL% neq 0 (
  echo ERROR: Node.js >= 18 required.
  pause
  exit /b 1
)
echo Node.js found: 
node --version
echo.
set "INSTALL_DIR=%PROGRAMFILES%\ForgePilot"
if not "%1"=="" set "INSTALL_DIR=%1"
echo Installing to: %INSTALL_DIR%
echo.
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
xcopy /E /I /Y "%~dp0\.." "%INSTALL_DIR%" >nul
echo.
echo Adding to PATH...
set "PATH=%PATH%;%INSTALL_DIR%"
setx PATH "%PATH%;%INSTALL_DIR%" >nul
echo.
echo Installation complete!
echo Run "forgepilot --version" to verify.
echo.
pause
