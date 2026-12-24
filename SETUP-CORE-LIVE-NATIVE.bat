@echo off
cd /d "%~dp0"
echo CORE Live native overlay - Windows only, no extension, no automatic capture.
echo Existing verified Qwen model setup is reused. If absent, run SETUP-CORE-LIVE-QWEN.bat once.
py -3 -c "import tkinter" || goto failed
py -3 -c "import win32com.client, pythoncom, pywinauto" >nul 2>&1
if not errorlevel 1 goto shortcuts
echo Installed app discovery, optional desktop speech and bounded Notepad actions need pywin32/pywinauto. Typed Qwen guidance still works without them.
choice /C YN /N /M "Install free app discovery, speech and bounded Notepad support [Y/N]? "
if errorlevel 2 goto shortcuts
py -3 -m pip install --user pywin32==311 pywinauto==0.6.9
if errorlevel 1 echo Optional speech install failed. Typed tasks remain available.
:shortcuts
py -3 -E "%~dp0tools\core_live_native_launcher.py" --install
pause
exit /b
:failed
echo Windows Python 3.11+ with Tkinter is required.
pause
exit /b 1
