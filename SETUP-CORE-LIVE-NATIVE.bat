@echo off
cd /d "%~dp0"
echo CORE Live native overlay - Windows only, no extension, no automatic capture.
echo Existing verified Qwen model setup is reused. If absent, run SETUP-CORE-LIVE-QWEN.bat once.
py -3 -c "import tkinter" || goto failed
py -3 -c "import win32com.client, pythoncom" >nul 2>&1
if not errorlevel 1 goto shortcuts
echo Installed app discovery and optional desktop speech need pywin32. Typed Qwen guidance still works without it.
choice /C YN /N /M "Install free app discovery and speech support [Y/N]? "
if errorlevel 2 goto shortcuts
py -3 -m pip install --user pywin32==311
if errorlevel 1 echo Optional speech install failed. Typed tasks remain available.
:shortcuts
py -3 -E "%~dp0tools\core_live_native_launcher.py" --install
pause
exit /b
:failed
echo Windows Python 3.11+ with Tkinter is required.
pause
exit /b 1
