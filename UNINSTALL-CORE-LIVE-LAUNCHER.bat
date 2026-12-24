@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python -E tools\core_live_launcher.py --uninstall
) else (
  py -3 -E tools\core_live_launcher.py --uninstall
)
pause
