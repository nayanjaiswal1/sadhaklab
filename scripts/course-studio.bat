@echo off
cd /d "%~dp0..\frontend"
if not exist node_modules call bun install --frozen-lockfile
bun tools/course-studio/server.ts --open
if errorlevel 1 pause
