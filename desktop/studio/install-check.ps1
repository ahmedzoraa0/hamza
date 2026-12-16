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
$apps = Get-ItemProperty 'HKCU:/Software/Microsoft/Windows/CurrentVersion/Uninstall/*' -ErrorAction SilentlyContinue
$entry = $apps | Where-Object { $_.DisplayName -eq $name -and $_.DisplayVersion -eq $version } | Select-Object -First 1
if (!$entry) { throw 'Wrong installed app display name or version' }
$target = ($entry.DisplayIcon -replace ',0
Write-Host "Verified Windows Apps entry $name $version, executable $target"
if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw 'Missing installed player' }
# Ask Windows to open each Unicode link, then verify the image and live window.
# WScript.Shell.TargetPath can return a lossy ANSI path on English Windows.
foreach ($folder in @('Programs','DesktopDirectory')) {
    $path = [Environment]::GetFolderPath($folder)
    $links = @(Get-ChildItem -LiteralPath $path -Filter "$name.lnk" -Recurse -File)
    if ($links.Count -ne 1) { throw "Missing or duplicate Arabic shortcut in $folder" }
    $link = $links[0].FullName
    Write-Host "Opening $link"
    $start = [System.Diagnostics.ProcessStartInfo]::new()
    $start.UseShellExecute = $true
    $start.FileName = $link
    $child = [System.Diagnostics.Process]::Start($start)
    if (!$child) { throw "Shell did not launch $folder shortcut" }
    try {
        if ($child.MainModule.FileName -ne $target) { throw "Unexpected player path $($child.MainModule.FileName)" }
        $deadline = (Get-Date).AddSeconds(25)
        do {
            Start-Sleep -Milliseconds 300
            $child.Refresh()
            if ($child.HasExited) { throw "Player exited before opening from $folder" }
        } until ($child.MainWindowHandle -ne [IntPtr]::Zero -or (Get-Date) -ge $deadline)
        if ($child.MainWindowHandle -eq [IntPtr]::Zero) { throw "No window from $folder" }
        Write-Host "Verified $folder shortcut $name for $version"
    } finally {
        if (!$child.HasExited -and $child.MainModule.FileName -eq $target) {
            $null = $child.CloseMainWindow()
            if (!$child.WaitForExit(4000)) { $child.Kill(); $child.WaitForExit() }
        }
    }
}
,'').Trim('"')
Write-Host "Verified Windows Apps entry $name $version, executable $target"
if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw 'Missing installed player' }
# Ask Windows to open each Unicode link, then verify the image and live window.
# WScript.Shell.TargetPath can return a lossy ANSI path on English Windows.
foreach ($folder in @('Programs','DesktopDirectory')) {
    $path = [Environment]::GetFolderPath($folder)
    $links = @(Get-ChildItem -LiteralPath $path -Filter "$name.lnk" -Recurse -File)
    if ($links.Count -ne 1) { throw "Missing or duplicate Arabic shortcut in $folder" }
    $link = $links[0].FullName
    Write-Host "Opening $link"
    $start = [System.Diagnostics.ProcessStartInfo]::new()
    $start.UseShellExecute = $true
    $start.FileName = $link
    $child = [System.Diagnostics.Process]::Start($start)
    if (!$child) { throw "Shell did not launch $folder shortcut" }
    try {
        if ($child.MainModule.FileName -ne $target) { throw "Unexpected player path $($child.MainModule.FileName)" }
        $deadline = (Get-Date).AddSeconds(25)
        do {
            Start-Sleep -Milliseconds 300
            $child.Refresh()
            if ($child.HasExited) { throw "Player exited before opening from $folder" }
        } until ($child.MainWindowHandle -ne [IntPtr]::Zero -or (Get-Date) -ge $deadline)
        if ($child.MainWindowHandle -eq [IntPtr]::Zero) { throw "No window from $folder" }
        Write-Host "Verified $folder shortcut $name for $version"
    } finally {
        if (!$child.HasExited -and $child.MainModule.FileName -eq $target) {
            $null = $child.CloseMainWindow()
            if (!$child.WaitForExit(4000)) { $child.Kill(); $child.WaitForExit() }
        }
    }
}
