@echo off
setlocal
cd /d "%~dp0"
echo CORE AI - development observation preview
echo Open http://127.0.0.1:39328 after the server reports ready.
echo Select Use as guest ^> Action planner preview ^> ask which app is active.
echo The only desktop action is a one-time app name read after Windows consent.
echo No downloads or model training occur. Ctrl+C stops the preview.
where py >nul 2>&1
if errorlevel 1 goto use_python
py -3 tools\action_preview_server.py --allow-desktop-observe
goto finish
:use_python
where python >nul 2>&1
if errorlevel 1 goto no_python
python tools\action_preview_server.py --allow-desktop-observe
goto finish
:no_python
echo Native Windows Python 3.11 or later is required. Do not run in WSL.
:finish
pause
