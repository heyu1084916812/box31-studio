@echo off
setlocal
set "target=%APPDATA%\Adobe\CEP\extensions\local.box31.studio"
if not exist "%~dp0panel\CSXS\manifest.xml" (echo Missing panel folder. Unzip the entire package first. & pause & exit /b 1)
if not exist "%target%" goto fresh
if not exist "%target%\CSXS\manifest.xml" goto unknown
findstr /L /C:"local.box31.studio.panel" "%target%\CSXS\manifest.xml" >nul || goto unknown
echo An older panel is installed at "%target%".
choice /C YN /N /M "Back it up and update it? [Y/N] "
if errorlevel 2 exit /b 0
if not errorlevel 1 exit /b 1
set "backup=%LOCALAPPDATA%\Box31\backups\panel_%RANDOM%_%RANDOM%"
if exist "%backup%" goto unknown
mkdir "%backup%" || (pause & exit /b 1)
xcopy "%target%\*" "%backup%\" /E /I /H /K /Q /Y >nul
if errorlevel 1 (echo Backup failed. No files were updated. & pause & exit /b 1)
echo Backup: "%backup%"
goto install
:unknown
echo Unexpected panel or backup path. No files were updated.
pause
exit /b 1
:fresh
mkdir "%target%" || (pause & exit /b 1)
:install
xcopy "%~dp0panel\*" "%target%\" /E /I /Q /Y >nul
if errorlevel 1 (echo Could not copy panel. & pause & exit /b 1)
echo Panel copied to "%target%".
echo Restart Illustrator and open Window - Extensions. No registry settings changed.
pause
