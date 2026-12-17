@echo off
setlocal
cd /d "%~dp0"
call npm ci || exit /b 1
call npm run icons || exit /b 1
call npm run build || exit /b 1
echo Installer in src-tauri\target\release\bundle\nsis
