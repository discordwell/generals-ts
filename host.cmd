@echo off
rem Starts the program of whoever hosts. It uses Node.js, and fetches that when it is not there.
setlocal
title Generals Unlimited
set "VERSION=v24.24.0"
set "NAME=node-%VERSION%-win-x64"
set "SUM=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
if /i not "%PROCESSOR_ARCHITECTURE%"=="ARM64" goto begin
set "NAME=node-%VERSION%-win-arm64"
set "SUM=e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f"

:begin
pushd "%~dp0program" 2>nul || goto packed
set "NODE=node\node.exe"
"%NODE%" -e "process.exit(parseInt(process.versions.node) >= 22 ? 0 : 1)" >nul 2>nul && goto run
for %%N in (node.exe) do set "NODE=%%~$PATH:N"
if not defined NODE goto fetch
"%NODE%" -e "process.exit(parseInt(process.versions.node) >= 22 ? 0 : 1)" >nul 2>nul && goto run

:fetch
echo.
echo  Generals Unlimited needs Node.js: 38 MB from nodejs.org, into this folder.
echo.
pause
"%SystemRoot%\System32\curl.exe" -fL -o node.zip "https://nodejs.org/dist/%VERSION%/%NAME%.zip" || goto failed
"%SystemRoot%\System32\certutil.exe" -hashfile node.zip SHA256 | "%SystemRoot%\System32\findstr.exe" /i /c:"%SUM%" >nul || goto failed
if not exist node mkdir node
"%SystemRoot%\System32\tar.exe" -xf node.zip -C node --strip-components 1 "%NAME%/node.exe" "%NAME%/LICENSE" || goto failed
del node.zip
set "NODE=node\node.exe"

:run
"%NODE%" host.mjs %*
if not %errorlevel%==0 pause
exit /b

:failed
if exist node.zip del node.zip
echo.
echo  That did not work. Is this computer on the internet, and is there room on this disk? If so, install Node.js from https://nodejs.org, then start this again.
pause
exit /b 1

:packed
echo.
echo  Unpack the whole ZIP first, then start host.cmd in the new folder.
pause
exit /b 1
