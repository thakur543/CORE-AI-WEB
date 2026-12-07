$ErrorActionPreference = 'Stop'
$bundleRoot = Split-Path -Parent $PSScriptRoot
$installer = Join-Path $bundleRoot 'INSTALL-CORE-AI-WSL-RUNTIME.ps1'

Write-Host 'The Windows-PyTorch local controller installer is retired.' -ForegroundColor Yellow
Write-Host 'CORE-LM now runs inside WSL 2 with Linux CPU PyTorch. Smart App Control remains enabled.' -ForegroundColor Cyan

if (-not (Test-Path -LiteralPath $installer -PathType Leaf)) {
    throw 'The permanent WSL installer is not beside this folder. Extract the complete CORE-AI-FINAL-COMPLETE bundle, apply CORE-AI-WSL-PERSISTENT-RUNTIME-0.1, then run INSTALL-CORE-AI-WSL-RUNTIME.bat from the bundle root.'
}

& $installer
