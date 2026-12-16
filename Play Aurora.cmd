@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%browser%" set "browser=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%browser%" (
  start "" "%browser%" --start-maximized --app="file:///%CD:\=/%/Play Atelier.html"
) else (
  start "" "Play Atelier.html"
)
