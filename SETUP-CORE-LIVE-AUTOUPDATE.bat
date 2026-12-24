@echo off
cd /d "%~dp0"
echo CORE Live Native one-time trusted GitHub update setup.
echo This updates only verified native source, never your Qwen weights or chat files.
echo Close any existing CORE Live companion before continuing.
py -3 -c "import tkinter" || goto failed
py -3 -c "import win32com.client, pythoncom, pywinauto" >nul 2>&1
if not errorlevel 1 goto setup
echo Optional local speech, app discovery and bounded Notepad actions need free pywin32 and pywinauto.
choice /C YN /N /M "Install missing free local dependencies [Y/N]? "
if errorlevel 2 goto setup
py -3 -m pip install --user pywin32==311 pywinauto==0.6.9
if errorlevel 1 echo Optional dependency install failed. Typed Qwen guidance remains available.
:setup
py -3 -E -B "%~dp0tools\native_live_updater.py" --install
echo.
echo If Qwen is not already set up, run SETUP-CORE-LIVE-QWEN.bat once.
pause
exit /b
:failed
echo Windows Python 3.11+ with Tkinter is required.
pause
exit /b 1
