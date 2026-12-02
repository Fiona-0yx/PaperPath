@echo off
cd /d "%~dp0blog-v3"
echo.
echo   LunJing: http://localhost:8765
echo   Close this window to stop.
echo.
start "" http://localhost:8765
node server.js
echo.
echo   Server stopped.
pause
