@echo off
setlocal
cd /d "%~dp0"
echo CORE AI Live is a local-only development preview. Native consent is required for each supported action.
echo Open http://127.0.0.1:39329/live-control.html in your browser. Ctrl+C stops the server.
where py >nul 2>nul
if errorlevel 1 (
  python tools\live_preview_server.py --allow-live
) else (
  py -3 tools\live_preview_server.py --allow-live
)
pause
