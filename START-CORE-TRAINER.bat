@echo off
setlocal
cd /d "%~dp0"
if not exist ".core-trainer-venv\Scripts\python.exe" (
  echo Run SETUP-CORE-TRAINER.bat once first.
  pause
  exit /b 1
)
".core-trainer-venv\Scripts\python.exe" -u trainer\server.py --cache "%LOCALAPPDATA%\CORE-AI\trainer\model" --jobs "%LOCALAPPDATA%\CORE-AI\trainer\jobs"
pause
