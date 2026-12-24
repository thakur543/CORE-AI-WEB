@echo off
setlocal
cd /d "%~dp0"
echo One-time setup downloads approximately 3.43 GB of free verified files.
echo This installs only the local Qwen vision model and llama.cpp runtime for CORE Live.
choice /C YN /M "Continue downloading"
if errorlevel 2 exit /b 0
where py >nul 2>nul
if errorlevel 1 (
  python tools\setup_live_qwen.py
) else (
  py -3 tools\setup_live_qwen.py
)
pause
