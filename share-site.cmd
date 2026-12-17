@echo off
rem Двойной клик: собрать сайт, запустить и получить публичную ссылку для показа.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\share.ps1" %*
pause
