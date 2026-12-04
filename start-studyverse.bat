@echo off
cd /d "%~dp0"
echo Starting StudyVerse AI (Backend + Frontend)...
start "" http://localhost:5173
npm run dev
