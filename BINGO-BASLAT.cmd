@echo off
rem ============================================================
rem  Akdeniz GGJ Bingo - yerel deneme ortamini tek tikla baslatir
rem  1) Firebase emulatoru (veritabani + giris + dosyalar)
rem  2) Gorevler ve yonetim hesabi (bos ise) yuklenir
rem  3) Site (http://localhost:5173) acilir
rem  Zaten aciksa yalnizca tarayicida acar.
rem  NOT: Bu yerel deneme surumudur; emulator kapaninca veriler sifirlanir.
rem ============================================================
chcp 65001 >nul
title Akdeniz GGJ Bingo - baslatici
cd /d "%~dp0"

where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden kurun. & pause & exit /b 1)
where java >nul 2>nul || (echo Java bulunamadi. Firebase emulatoru icin Java 11+ gerekli. & pause & exit /b 1)
if not exist node_modules (echo Ilk calistirma: paketler kuruluyor... & call npm install)

set /a TRIES=0
netstat -ano | findstr /r /c:":8080 .*LISTENING" >nul && goto seed

echo Veritabani (Firebase emulatoru) baslatiliyor... Bu pencereyi kapatabilirsiniz.
start "Bingo - veritabani (KAPATMAYIN)" /min cmd /c "node scripts\build-rules.mjs admin@example.com gglabakdeniz && npx -y firebase-tools emulators:start --only auth,firestore,storage --project demo-ggj-bingo"

:waitemu
set /a TRIES+=1
if %TRIES% GTR 90 (echo Emulator 3 dakikada acilmadi. "Bingo - veritabani" penceresindeki hataya bakin. & pause & exit /b 1)
timeout /t 2 /nobreak >nul
netstat -ano | findstr /r /c:":8080 .*LISTENING" >nul || goto waitemu
netstat -ano | findstr /r /c:":9099 .*LISTENING" >nul || goto waitemu
netstat -ano | findstr /r /c:":9199 .*LISTENING" >nul || goto waitemu
timeout /t 2 /nobreak >nul

:seed
call node scripts\seed-emulator.mjs

netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul && goto open
echo Site baslatiliyor...
start "Bingo - site (KAPATMAYIN)" /min cmd /c "npx vite --mode emulator --port 5173 --strictPort"
set /a TRIES=0
:waitsite
set /a TRIES+=1
if %TRIES% GTR 60 (echo Site acilmadi. "Bingo - site" penceresine bakin. & pause & exit /b 1)
timeout /t 1 /nobreak >nul
netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul || goto waitsite

:open
start "" http://localhost:5173
exit /b 0
