@echo off
chcp 65001 >nul
title userscript-log-server
set "LOGSRV=D:\Repo\jsbrower\log-server.js"
if not exist "%LOGSRV%" (
  echo [ERROR] log-server.js not found: %LOGSRV%
  pause
  exit /b 1
)
echo Starting log server ...
where node >nul 2>nul
if %errorlevel%==0 (
  node "%LOGSRV%"
) else (
  "C:\Users\12104\.workbuddy\binaries\node\versions\22.22.2-6\node.exe" "%LOGSRV%"
)
echo.
echo [log server stopped] press any key to close
pause
