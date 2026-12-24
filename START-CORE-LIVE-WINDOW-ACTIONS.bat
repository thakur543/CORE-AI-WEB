@echo off
setlocal
cd /d "%~dp0"
echo Starting local CORE Live with explicitly bounded Calculator and empty Notepad actions.
where py >nul 2>nul
if errorlevel 1 (
  python tools\live_preview_server.py --allow-live --allow-qwen --allow-window-actions --open-browser
) else (
  py -3 tools\live_preview_server.py --allow-live --allow-qwen --allow-window-actions --open-browser
)
pause
