param([string]$Apk='.expo\Taskara.apk')
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
if(!$env:ANDROID_HOME){$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"}
if(!$env:JAVA_HOME){$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"}
$env:Path="$env:JAVA_HOME\bin;$env:Path"
$bt=Join-Path $env:ANDROID_HOME 'build-tools\36.0.0'
$f=Get-Item -LiteralPath $Apk
$cert=& "$bt\apksigner.bat" verify --verbose --print-certs $f.FullName
if($LASTEXITCODE -or !($cert -match 'SHA-256 digest: 406f345b37cbde74c34e091005143260e2b04dc5ee2e0ed2347aa046892d2a26') -or !($cert -match 'CN=Tasakara Android Release') -or ($cert -match 'Android Debug')){throw 'Unexpected signer or invalid signature'}
$cert | Select-String 'Verified using|Signer #1 certificate (DN|SHA-256 digest)'
& "$bt\zipalign.exe" -c -P 16 4 $f.FullName
if($LASTEXITCODE){throw 'Alignment check failed'}
$config=(Get-Content -LiteralPath app.json -Raw|ConvertFrom-Json).expo
$meta=[regex]::Escape("name='com.anonymous.tasakara' versionCode='$($config.android.versionCode)' versionName='$($config.version)'")
$info=& "$bt\aapt.exe" dump badging $f.FullName
$info | Select-String "^package:|^sdkVersion|^targetSdkVersion|^application-label:|^application-icon|^uses-permission:|^native-code|^launchable-activity" | ForEach-Object Line
if(!($info -match $meta) -or !($info -match "^application-label:'Taskara'") -or !($info -match '^application-icon') -or ($info -match 'application-debuggable|SYSTEM_ALERT_WINDOW|EXTERNAL_STORAGE|RECORD_AUDIO|AD_ID|USE_BIOMETRIC|USE_FINGERPRINT|INSTALL_REFERRER|BADGE_COUNT')){throw 'Unexpected Android metadata'}
$xml=& "$bt\aapt.exe" dump xmltree $f.FullName AndroidManifest.xml
if($xml -match 'usesCleartextTraffic.*0xffffffff|allowBackup.*0xffffffff|debuggable.*0xffffffff'){throw 'Unsafe manifest flags'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z=[IO.Compression.ZipFile]::OpenRead($f.FullName)
try{
 $bundle=$z.GetEntry('assets/index.android.bundle')
 if(!$bundle -or $bundle.Length -lt 1MB){throw 'Missing embedded bundle'}
 $stream=$bundle.Open()
 $memory=[IO.MemoryStream]::new()
 $stream.CopyTo($memory);$stream.Dispose()
 $data=$memory.ToArray();$memory.Dispose()
 $js=[Text.Encoding]::ASCII.GetString($data)
 if([BitConverter]::ToString($data,0,8) -ne 'C6-1F-BC-03-C1-03-19-1F'){throw 'Hermes header invalid'}
 if(!$js.Contains('taskara-ac750') -or $js -match 'Task assistant|Ask Assist|Preview tasks|api.groq.com|openrouter.ai|demo-tasakara|127.0.0.1:9099|EXPO_PUBLIC_(GROQ|OPENROUTER)|gsk_[a-zA-Z0-9]{24,}|sk-or-v1-[a-zA-Z0-9]{25,}|-----BEGIN (RSA )?PRIVATE KEY-----|TASAKARA_STORE_PASS'){throw 'Unexpected QA or private key marker in bundle'}
 if($z.Entries.FullName -match '(\.env|\.keystore|\.jks|\.p12|\.pem|\.dpapi)$'){throw 'Unwanted credentials file'}
 $guardFound=$false
 foreach($dex in $z.Entries){
   if($dex.FullName -notmatch '^classes[0-9]*\.dex$'){continue}
   $stream=$dex.Open()
   $mem=[IO.MemoryStream]::new()
   $stream.CopyTo($mem);$stream.Dispose()
   $native=[Text.Encoding]::ASCII.GetString($mem.ToArray());$mem.Dispose()
   if($native.Contains('Taskara expired reminder suppressed')){$guardFound=$true;break}
 }
 if(!$guardFound){throw 'Native notification deadline guard missing from DEX'}
 Write-Output 'Native notification deadline guard found in DEX'
 $fonts=@($z.Entries.FullName -match '\.(ttf|otf)$')
 $images=@($z.Entries.FullName -match '\.(webp|png)$')
 if($fonts.Count -lt 3 -or !$images.Count){throw 'Required assets missing'}
 Write-Output "Embedded Hermes bytes $($bundle.Length), fonts $($fonts.Count), images $($images.Count)"
}finally{$z.Dispose()}
$f | Format-List FullName,Length,LastWriteTime
Get-FileHash -Algorithm SHA256 -LiteralPath $f.FullName | Format-List Hash
