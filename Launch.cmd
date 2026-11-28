@echo off
start "" /min "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Sta -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "%~dp0Panel.ps1"
