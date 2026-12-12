@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js sa nenasiel. Otvor nove okno po jeho instalacii.
  pause
  exit /b 1
)
node serve-local.mjs
if errorlevel 1 pause
popd
