@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required on PATH. Install Node.js 18+ and retry.
  pause
  exit /b 1
)
if not defined SCENELOOM_PORT set "SCENELOOM_PORT=4317"
start "" /min node server.cjs
for /L %%i in (1,1,20) do (
  curl.exe --noproxy "*" -sf http://127.0.0.1:%SCENELOOM_PORT%/data >nul && goto ready
  timeout /t 1 /nobreak >nul
)
if not exist "SceneLoom-Offline.html" node build.cjs
if exist "SceneLoom-Offline.html" (
  start "" "SceneLoom-Offline.html"
) else (
  echo Could not start the SceneLoom server or build offline fallback.
  pause
)
exit /b
:ready
start "" http://127.0.0.1:%SCENELOOM_PORT%/
