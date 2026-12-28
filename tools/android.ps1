param([switch]$Emulators,[switch]$PrepareKey,[switch]$SkipPrebuild)
$ErrorActionPreference="Stop"
Set-Location (Split-Path $PSScriptRoot)
if(!$env:ANDROID_HOME){$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"}
if(!$env:JAVA_HOME){$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"}
$env:Path="$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
$env:CI="1"
$env:NODE_ENV="production"
$env:EXPO_NO_TELEMETRY="1"
$env:TASAKARA_EMULATORS=if($Emulators){"1"}else{"0"}
$keys=Join-Path $HOME '.tasakara-release'
$env:TASAKARA_STORE=Join-Path $keys 'tasakara.p12'
$secret=Join-Path $keys 'password.dpapi'
if(!$Emulators){
 if(!(Test-Path -LiteralPath $secret -PathType Leaf) -or !(Test-Path -LiteralPath $env:TASAKARA_STORE -PathType Leaf)){throw 'Existing release keystore and protected password are required.'}
}
try{
 if(!$Emulators){
   $secure=Get-Content -LiteralPath $secret | ConvertTo-SecureString
   $env:TASAKARA_STORE_PASS=[Net.NetworkCredential]::new('',$secure).Password
   $cert=keytool.exe -list -v -keystore $env:TASAKARA_STORE -storepass:env TASAKARA_STORE_PASS -alias tasakara
   if($LASTEXITCODE -or !(($cert -replace ':','') -match '406f345b37cbde74c34e091005143260e2b04dc5ee2e0ed2347aa046892d2a26')){throw 'Release signing certificate mismatch'}
   Write-Output 'Verified original Android release identity.'
 }
 if($PrepareKey){return}
 if(!$SkipPrebuild){
   & .\node_modules\.bin\expo.cmd prebuild --platform android --no-install
   if($LASTEXITCODE){throw 'Expo prebuild failed'}
 }
 node tools/configure-android.cjs
 if($LASTEXITCODE){throw 'Gradle configuration failed'}
 $abis=if($Emulators){'x86_64'}else{'arm64-v8a,armeabi-v7a,x86_64'}
 Push-Location android
 try{
   .\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=$abis" "-Dorg.gradle.jvmargs=-Xmx2500m -XX:MaxMetaspaceSize=896m -Dfile.encoding=UTF-8" --no-parallel --max-workers=3 --console=plain
   if($LASTEXITCODE){throw 'Android build failed'}
 }finally{Pop-Location}
 $dest=if($Emulators){'emulator-test.apk'}else{'Taskara.apk'}
 Copy-Item -LiteralPath android\app\build\outputs\apk\release\app-release.apk -Destination ".expo\$dest"
}finally{$env:TASAKARA_STORE_PASS=$null;$env:TASAKARA_EMULATORS=$null}
