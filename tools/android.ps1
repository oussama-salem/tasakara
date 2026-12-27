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
 if(!(Test-Path -LiteralPath $keys)){
   [void](New-Item -ItemType Directory -Path $keys)
   $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
   icacls.exe $keys /inheritance:r /grant:r "*${sid}:(OI)(CI)F" | Out-Null
   if($LASTEXITCODE){throw 'Unable to protect signing directory'}
 }
 if(!(Test-Path $secret)){
   if(Test-Path $env:TASAKARA_STORE){throw 'Signing credentials missing for existing key'}
   $bytes=New-Object byte[] 36
   [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
   [Convert]::ToBase64String($bytes) | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
 }
 $secure=Get-Content -LiteralPath $secret | ConvertTo-SecureString
 $env:TASAKARA_STORE_PASS=[Net.NetworkCredential]::new('',$secure).Password
 if(!(Test-Path $env:TASAKARA_STORE)){
   keytool.exe -genkeypair -keystore $env:TASAKARA_STORE -storetype PKCS12 -alias tasakara -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Tasakara Android Release" -storepass:env TASAKARA_STORE_PASS
   if($LASTEXITCODE){throw 'Signing key creation failed'}
 }
}
try{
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
 $dest=if($Emulators){'emulator-test.apk'}else{'Tasakara.apk'}
 Copy-Item -LiteralPath android\app\build\outputs\apk\release\app-release.apk -Destination ".expo\$dest"
}finally{$env:TASAKARA_STORE_PASS=$null;$env:TASAKARA_EMULATORS=$null}
