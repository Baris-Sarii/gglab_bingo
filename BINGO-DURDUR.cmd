@echo off
rem Akdeniz GGJ Bingo - yerel deneme ortamini kapatir (emulator + site)
chcp 65001 >nul
for %%P in (5173 8080 9099 9199 4000 4400 4500 9150) do (
  for /f "tokens=5" %%I in ('netstat -ano ^| findstr /r /c:":%%P .*LISTENING"') do taskkill /PID %%I /T /F >nul 2>nul
)
echo Bingo durduruldu.
timeout /t 2 /nobreak >nul
