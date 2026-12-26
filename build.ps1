param([switch]$SignOnly, [switch]$Unsigned)
. "$PSScriptRoot\environment.ps1"
function Confirm-ToolExit {
  if ($LASTEXITCODE -ne 0) {throw "Proses gagal ($LASTEXITCODE)"}
}
if ($Unsigned -and $SignOnly) { throw 'Pilih salah satu mode build.' }
if (!$SignOnly) {
  npm.cmd ci --no-audit --no-fund
  Confirm-ToolExit
  npm.cmd test
  Confirm-ToolExit
  cargo test --manifest-path src-tauri\Cargo.toml --lib --quiet
  Confirm-ToolExit
  npm.cmd run tauri -- android build --apk --ci
  Confirm-ToolExit
}
$apks = @(Get-ChildItem -LiteralPath "src-tauri\gen\android\app\build\outputs\apk\universal\release" -Filter "*-unsigned.apk")
if ($apks.Count -ne 1) {throw "Perlu satu APK universal unsigned"}
# Google login needs the OAuth client ID even when Android optimizes release resources.
$firebase = Join-Path $PSScriptRoot 'src-tauri\gen\android\app\google-services.json'
if (Test-Path $firebase) {
  $cfg = Get-Content -Raw -LiteralPath $firebase | ConvertFrom-Json
  $appId = (Get-Content -Raw -LiteralPath 'src-tauri\tauri.conf.json' | ConvertFrom-Json).identifier
  $client = $cfg.client | Where-Object { $_.client_info.android_client_info.package_name -eq $appId }
  if (!$client) { throw "Paket Android belum terdaftar untuk Firebase." }
  if ($client.oauth_client.client_type -contains 3) {
    $resources = aapt.exe dump resources $apks[0].FullName
    Confirm-ToolExit
    if (!($resources -match 'string/default_web_client_id')) { throw "ID klien Google tidak ditemukan di APK." }
  }
}
if ($Unsigned) { $apks[0].FullName; return }
New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot '.tools') -Force | Out-Null
$private = Join-Path $env:LOCALAPPDATA 'Saku-AndroidSigning'
$keystore = Join-Path $private 'saku-release.p12'
$secret = Join-Path $private 'password.dpapi'
$dest = Join-Path $PSScriptRoot 'Saku.apk'
$align = Join-Path $PSScriptRoot '.tools\saku-aligned.apk'
New-Item -ItemType Directory -Path $private -Force | Out-Null
try {
  if (!(Test-Path $secret) -and !(Test-Path $keystore)) {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $pass = ConvertTo-SecureString -AsPlainText -Force -String ([Convert]::ToBase64String($bytes))
    $pass | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
    $env:SAKU_SIGN_PASS = [System.Net.NetworkCredential]::new('', $pass).Password
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $keystore -storetype PKCS12 -alias saku -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Saku Android" -storepass:env SAKU_SIGN_PASS -keypass:env SAKU_SIGN_PASS
    Confirm-ToolExit
  }
  if (!(Test-Path $keystore) -or !(Test-Path $secret)) {throw 'Kunci penandatanganan belum lengkap. Pulihkan salinan asli.'}
  $pass = Get-Content -LiteralPath $secret | ConvertTo-SecureString
  $env:SAKU_SIGN_PASS = [System.Net.NetworkCredential]::new('', $pass).Password
  zipalign.exe -f -P 16 4 $apks[0].FullName $align
  Confirm-ToolExit
  apksigner.bat sign --ks $keystore --ks-key-alias saku --ks-pass env:SAKU_SIGN_PASS --out $dest $align
  Confirm-ToolExit
} finally { Remove-Item Env:\SAKU_SIGN_PASS -ErrorAction SilentlyContinue }
apksigner.bat verify --verbose $dest
Confirm-ToolExit
zipalign.exe -c -P 16 4 $dest
Confirm-ToolExit
Get-Item $dest | Select-Object FullName,Length
Get-FileHash $dest -Algorithm SHA256
