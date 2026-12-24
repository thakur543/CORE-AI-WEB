@echo off
setlocal
cd /d "%~dp0"
echo Starting opt-in Windows selected-app discovery. No general click/type control.
where py >nul 2>nul
if errorlevel 1 (
  python tools\live_preview_server.py --allow-live --allow-qwen --allow-window-actions --allow-app-discovery --open-browser
) else (
  py -3 tools\live_preview_server.py --allow-live --allow-qwen --allow-window-actions --allow-app-discovery --open-browser
)
pause
