[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$Version,
  [switch]$DraftOnly,
  [switch]$Resume,
  [ValidatePattern('^[0-9a-fA-F]{64}$')][string]$VerifiedApkSha256
)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$env:CI='1'
$env:GIT_TERMINAL_PROMPT='0'
$env:GCM_INTERACTIVE='Never'
$env:EXPO_NO_TELEMETRY='1'
$env:TASAKARA_EMULATORS='0'
$env:TASKARA_DESKTOP=[Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)
if(!(Test-Path -LiteralPath $env:TASKARA_DESKTOP -PathType Container)){throw 'Desktop not found.'}
if($Version -cnotmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'){throw 'Expected a stable x.y.z version.'}
$previousNodeEnv=$env:NODE_ENV
try {
  & "$PSScriptRoot\android.ps1" -PrepareKey
  $env:NODE_ENV=$null
  $env:TASAKARA_EMULATORS='0'
  $arguments=@($Version)
  if($DraftOnly){$arguments+='--draft'}
  if($Resume){$arguments+='--resume'}
  if($VerifiedApkSha256){$arguments+=@('--tested',$VerifiedApkSha256)}
  node tools/release.cjs @arguments
  if($LASTEXITCODE){throw 'Release stopped. Correct the failure and resume the same version.'}
} finally {
  $env:NODE_ENV=$previousNodeEnv
}
