@echo off
REM ============================================================
REM  ColdWatch - build the Android app (APK)
REM  Needs: Node.js + Android Studio (already on this PC)
REM  Result: ColdWatch.apk in this folder -> copy to your phone and install
REM ============================================================
cd /d "%~dp0"
REM Android needs Java 17 or 21 (not Java 24). Use the one bundled with Android Studio.
for %%D in ("C:\Program Files\Android\Android Studio\jbr" "C:\Program Files\Android\Android Studio1\jbr") do if exist "%%~D\bin\java.exe" set "JAVA_HOME=%%~D"
set "PATH=%JAVA_HOME%\bin;%PATH%"
echo Using Java: %JAVA_HOME%
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"

echo [1/5] Installing packages...
call npm install || goto :fail

if not exist android (
  echo [2/5] Creating Android project...
  call npx cap add android || goto :fail
) else ( echo [2/5] Android project already exists )

echo [3/5] Camera permission + app icon...
node tools\patch-android.js || goto :fail
call npx capacitor-assets generate --android --iconBackgroundColor "#04070d" --splashBackgroundColor "#04070d" >nul 2>&1
echo sdk.dir=%ANDROID_HOME:\=\\%> android\local.properties

echo [4/5] Copying website into the app...
call npx cap sync android || goto :fail

echo [5/5] Building APK (first time takes 5-10 minutes)...
cd android
call "%~dp0android\gradlew.bat" assembleDebug || goto :fail
cd ..
copy /y android\app\build\outputs\apk\debug\app-debug.apk ColdWatch.apk >nul
echo.
echo DONE!  ColdWatch.apk is ready in: %CD%
echo Send it to your Android phone (WhatsApp / Google Drive / USB) and tap to install.
pause
exit /b 0
:fail
echo.
echo BUILD FAILED - scroll up to see the error.
pause
exit /b 1
