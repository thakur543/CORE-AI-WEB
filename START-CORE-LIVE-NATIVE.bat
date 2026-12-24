@echo off
cd /d "%~dp0"
py -3 -E "%~dp0tools\core_live_native_launcher.py" --desktop
if errorlevel 1 pause
