@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required on PATH. Install Node.js 24.16+ and retry.
  pause
  exit /b 1
)
node dispatch.cjs %1
pause
