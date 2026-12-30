@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required on PATH. Install Node.js 18+ and retry.
  pause
  exit /b 1
)
echo SceneLoom - Local Ollama review
if exist "briefs\SceneLoom-review.json" (
  echo Using the last exported dashboard metrics. To refresh, click Prepare brief in SceneLoom.
  node local-agent.cjs --direct --review
) else (
  echo No metrics exported yet. Running a local connection test only.
  echo To review metrics, open SceneLoom and click Prepare brief first.
  node local-agent.cjs --direct
)
if errorlevel 1 echo Check the messages above. No content was posted.
pause
