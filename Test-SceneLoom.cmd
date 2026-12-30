@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required on PATH. Install Node.js 18+ and retry.
  pause
  exit /b 1
)
node pilot.cjs %1
if errorlevel 1 echo Pilot incomplete. No publishing or rendering requested.
pause
