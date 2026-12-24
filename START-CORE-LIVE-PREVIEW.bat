@echo off
setlocal
cd /d "%~dp0"
echo CORE AI Live is a local-only development preview. Native consent is required for each supported action.
echo Opening the local CORE AI interface. Ctrl+C stops the server.
where py >nul 2>nul
if errorlevel 1 (
  python tools\live_preview_server.py --allow-live --open-browser
) else (
  py -3 tools\live_preview_server.py --allow-live --open-browser
)
pause
