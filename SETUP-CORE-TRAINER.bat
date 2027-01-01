@echo off
setlocal
cd /d "%~dp0"
echo CORE AI local 2.21B training companion. Installs CPU PyTorch and the pinned training foundation (about 4.55 GB).
echo Requires Python 3.12 and enough RAM and disk. No paid service or credentials.
set /p "ANSWER=Continue? [y/N] "
if /I not "%ANSWER%"=="y" exit /b 0
py -3.12 -m venv .core-trainer-venv || goto failed
".core-trainer-venv\Scripts\python.exe" -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.10.0 || goto failed
".core-trainer-venv\Scripts\python.exe" -m pip install -r trainer\requirements.txt || goto failed
set "HF_HOME=%LOCALAPPDATA%\CORE-AI\trainer\hf"
".core-trainer-venv\Scripts\python.exe" trainer\fit.py --cache "%LOCALAPPDATA%\CORE-AI\trainer\model" --prepare || goto failed
echo Setup complete. Run START-CORE-TRAINER.bat.
pause
exit /b 0
:failed
echo Setup did not finish. No model was changed. Review the error above.
pause
exit /b 1
