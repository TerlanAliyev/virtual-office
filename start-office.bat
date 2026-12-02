@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "node_modules\three\build\three.module.js" (
  echo Three.js yuklenir...
  call npm install --silent
)
python server.py
