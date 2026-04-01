@echo off
chcp 65001 >nul
title Auto_check Scheduler
echo ============================================
echo   Auto_check Scheduler
echo   定时运行 PT_check 测试
echo   运行时间: 07:00 09:00 12:00 15:00 17:00 19:00
echo ============================================
echo.

cd /d "%~dp0"
node scheduler.js

pause
