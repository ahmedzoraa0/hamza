# Run the real current-user installer only in an ephemeral GitHub-hosted VM.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted Windows runner required' }
$name = 'همزة'
$config = Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json
$version = (Get-Content studio/version.json -Raw | ConvertFrom-Json).version
if ($config.productName -ne $name -or $config.version -ne $version) { throw 'Incorrect Windows product or version' }
$installer = Get-ChildItem src-tauri/target/release/bundle/nsis/*.exe | Select-Object -First 1
$process = Start-Process -FilePath $installer.FullName -ArgumentList '/S' -PassThru -Wait
if ($process.ExitCode -ne 0) { throw "Installation failed $($process.ExitCode)" }
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in @('Programs','DesktopDirectory')) {
    $path = [Environment]::GetFolderPath($folder)
    $links = @(Get-ChildItem -LiteralPath $path -Filter "$name.lnk" -Recurse -File)
    if ($links.Count -ne 1) { throw "Missing or duplicate Arabic shortcut in $folder" }
    $target = $shell.CreateShortcut($links[0].FullName).TargetPath
    if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw "Broken shortcut in $folder" }
    Write-Host "Verified $folder shortcut $name for $version"
}
$apps = Get-ItemProperty 'HKCU:/Software/Microsoft/Windows/CurrentVersion/Uninstall/*' -ErrorAction SilentlyContinue
if (!($apps | Where-Object { $_.DisplayName -eq $name -and $_.DisplayVersion -eq $version })) {
    throw 'Wrong installed app display name or version'
}
Write-Host "Verified Windows Apps entry $name $version"
