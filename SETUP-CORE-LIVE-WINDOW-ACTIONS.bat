@echo off
setlocal
cd /d "%~dp0"
echo Optional local Windows UI Automation dependency. No AI provider, no admin access required.
choice /C YN /M "Install pywinauto into your existing Python"
if errorlevel 2 exit /b 0
where py >nul 2>nul
if errorlevel 1 (
  python -m pip install pywinauto==0.6.9
) else (
  py -3 -m pip install pywinauto==0.6.9
)
pause
