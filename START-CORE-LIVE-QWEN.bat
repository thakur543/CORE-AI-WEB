@echo off
setlocal
cd /d "%~dp0"
echo Starting CORE AI with optional local Qwen vision. First analysis may take time.
where py >nul 2>nul
if errorlevel 1 (
  python tools\live_preview_server.py --allow-live --allow-qwen --open-browser
) else (
  py -3 tools\live_preview_server.py --allow-live --allow-qwen --open-browser
)
pause
