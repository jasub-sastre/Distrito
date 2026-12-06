@echo off
cd /d "%~dp0"
if exist "%~dp0distrito.local.cmd" call "%~dp0distrito.local.cmd"
echo Distrito: http://127.0.0.1:4371/
node server.mjs
pause
