@echo off
REM Opens the ColdWatch website at http://localhost:5500
cd /d "%~dp0web"
start "" http://localhost:5500
python -m http.server 5500
