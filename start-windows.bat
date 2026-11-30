@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 or newer from nodejs.org first. & pause & exit /b 1)
if not exist .env copy .env.example .env >nul
start "Tattva" cmd /k node server.mjs
start "" http://localhost:3000
