@echo off
setlocal EnableExtensions
where pwsh >nul 2>nul
if errorlevel 1 (
  echo PowerShell 7 is required. Install it, then run this script again.
  exit /b 1
)
pwsh -NoLogo -NoProfile -File "%~dp0scripts\run-loop.ps1" %*
exit /b %ERRORLEVEL%