@echo off
setlocal
cd /d "%~dp0"

echo ==========================================
echo   The Green Sash - Windows Installer
echo ==========================================
echo.
echo This will install build dependencies, build the game,
echo and create a Windows Setup.exe in the release folder.
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js was not found. Install Node.js LTS first.
  echo https://nodejs.org/
  pause
  exit /b 1
)

echo [1/2] Installing project dependencies...
call npm.cmd install
if errorlevel 1 (
  echo.
  echo ERROR: Dependency installation failed.
  pause
  exit /b 1
)

echo.
echo [2/2] Building the Windows installer...
call npm.cmd run dist
if errorlevel 1 (
  echo.
  echo ERROR: Installer build failed.
  pause
  exit /b 1
)

echo.
echo SUCCESS! Your installer should be in:
echo %~dp0release
start "" "%~dp0release"
pause
