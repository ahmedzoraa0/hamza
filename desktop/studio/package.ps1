# Staging only. No GitHub write token, tag, or release operation is involved.
param([switch]$Sign)
$ErrorActionPreference = 'Stop'
$version = (Get-Content "$PSScriptRoot/version.json" -Raw | ConvertFrom-Json).version
$config = Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json
if ($config.version -ne $version -or $config.identifier -ne 'com.aaz.player.studio') {
    throw 'Wrong Studio build'
}
$installers = @(Get-ChildItem 'src-tauri/target/release/bundle/nsis/*.exe')
if ($installers.Count -ne 1) { throw 'Expected one checked NSIS installer' }
$output = New-Item -ItemType Directory -Path 'studio-out'
$fileName = "Hamza-Studio-Setup-$version.exe"
$setup = Join-Path $output.FullName $fileName
Copy-Item -LiteralPath $installers[0].FullName -Destination $setup
$fileHash = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $output.FullName 'SHA256SUMS.txt'), "$fileHash  $fileName`n", [Text.Encoding]::ASCII)
if (-not $Sign) { return }
if ($config.productName -ne 'Hamza Studio' -or !$env:AAZ_UPDATER_SIGNING_KEY -or !$env:AAZ_UPDATER_PUBLIC_KEY) {
    throw 'Signed packaging needs the stable build and both updater keys'
}
$keyFile = Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString() + '.key')
try {
    $secret = ($env:AAZ_UPDATER_SIGNING_KEY -replace "`r`n", "`n").Trim() + "`n"
    [IO.File]::WriteAllText($keyFile, $secret, [Text.UTF8Encoding]::new($false))
    $comment = "aaz-player|version=$version|file=$fileName|sha256=$fileHash"
    if ($env:AAZ_UPDATER_SIGNING_KEY_PASSWORD) {
        $env:AAZ_UPDATER_SIGNING_KEY_PASSWORD | minisign -S -s $keyFile -m $setup -t $comment
    } else {
        minisign -S -s $keyFile -m $setup -t $comment
    }
    if ($LASTEXITCODE) { throw 'Installer signing failed' }
    $publicKey = ($env:AAZ_UPDATER_PUBLIC_KEY.Trim() -split "`n")[-1].Trim()
    minisign -V -P $publicKey -m $setup -x "$setup.minisig"
    if ($LASTEXITCODE) { throw 'Installer signature check failed' }
} finally {
    Remove-Item -LiteralPath $keyFile -Force -ErrorAction SilentlyContinue
}
