$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# Accept an existing Android SDK / NDK or use the Android Studio defaults.
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = $env:ANDROID_SDK_ROOT }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (!$env:NDK_HOME) { $env:NDK_HOME = $env:ANDROID_NDK_HOME }
if (!$env:NDK_HOME) { $env:NDK_HOME = Join-Path $env:ANDROID_HOME 'ndk\28.2.13676358' }
$env:ANDROID_NDK_HOME = $env:NDK_HOME
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\build-tools\36.0.0;$env:Path"

# A portable toolchain is optional. Fresh clones use rustup from PATH.
if ((Test-Path '.tools\cargo\bin\rustup.exe') -and (Test-Path '.tools\rustup\toolchains')) {
  $env:RUSTUP_HOME = Join-Path $PSScriptRoot '.tools\rustup'
  $env:CARGO_HOME = Join-Path $PSScriptRoot '.tools\cargo'
  $env:Path = "$env:CARGO_HOME\bin;$env:Path"
}
if (!$env:CARGO_BUILD_JOBS) { $env:CARGO_BUILD_JOBS = '4' }
