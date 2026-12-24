@echo off
cd /d "%~dp0"
py -3 -E -B "%~dp0tools\native_live_updater.py" --uninstall
pause
