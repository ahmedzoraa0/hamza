# Exercise only disposable GitHub-hosted Windows machines.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted Windows runner required' }
$name = 'همزة'
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$installer = Get-ChildItem src-tauri/target/release/bundle/nsis/*.exe | Select-Object -First 1
function Invoke-Setup([string]$exe, [string]$options) {
    $process = Start-Process -FilePath $exe -ArgumentList $options -PassThru -Wait
    if ($process.ExitCode -ne 0) { throw "Installer returned $($process.ExitCode) for $options" }
}
function Test-Launch([string]$file, [string]$arguments = '') {
    $start = [System.Diagnostics.ProcessStartInfo]::new()
    $start.UseShellExecute = $true
    $start.FileName = $file
    $start.Arguments = $arguments
    $child = [System.Diagnostics.Process]::Start($start)
    if (!$child) { throw "Windows could not open $file" }
    try {
        $deadline = (Get-Date).AddSeconds(25)
        do {
            Start-Sleep -Milliseconds 300
            $child.Refresh()
            if ($child.HasExited) { throw "Player exited before opening $file" }
        } until ($child.MainWindowHandle -ne [IntPtr]::Zero -or (Get-Date) -ge $deadline)
        if ($child.MainWindowHandle -eq [IntPtr]::Zero -or $child.MainModule.FileName -ne $target) { throw "Unexpected player window for $file" }
        Write-Host "Verified launch $file $arguments"
    } finally {
        if (!$child.HasExited -and $child.MainModule.FileName -eq $target) {
            $null = $child.CloseMainWindow()
            if (!$child.WaitForExit(4000)) { $child.Kill(); $child.WaitForExit() }
        }
    }
}
foreach ($mode in 'CurrentUser','AllUsers','CurrentUser') {
    $all = $mode -eq 'AllUsers'
    $hive = if ($all) {'HKLM:'} else {'HKCU:'}
    $folders = if ($all) { 'CommonPrograms','CommonDesktopDirectory' } else { 'Programs','DesktopDirectory' }
    $key = "$hive\Software\Microsoft\Windows\CurrentVersion\Uninstall\$name"
    $cap = "$hive\Software\Hamza\Capabilities"
    Invoke-Setup $installer.FullName "/S /$mode"
    $entry = Get-ItemProperty -LiteralPath $key
    if ($entry.Publisher -cne 'أحمد أشرف زُرعه') { throw "Unexpected Windows publisher: $($entry.Publisher)" }
    Write-Host "Verified $mode publisher $($entry.Publisher)"
    $target = ($entry.DisplayIcon -replace ',0$','').Trim('"')
    Write-Host "Verified $mode $name $version executable $target"
    if ($entry.DisplayVersion -ne $version -or $entry.DisplayName -ne $name -or !(Test-Path $target) -or (Split-Path $target -Leaf) -ne 'Hamza.exe') { throw 'Unexpected player identity' }
    if ($all -and !$target.StartsWith("$env:ProgramFiles\")) { throw 'Expected Program Files' }
    if ((Get-Item "$hive\Software\RegisteredApplications").GetValue('همزة') -ne 'Software\Hamza\Capabilities') { throw 'Missing Default Apps entry' }
    if ((Get-Item $cap).GetValue('ApplicationName') -cne $name -or
        (Get-Item "$hive\Software\Classes\Applications\Hamza.exe").GetValue('FriendlyAppName') -cne $name) {
        throw 'Incorrect name in Default Apps or Open With'
    }
    $types = Get-Item "$cap\FileAssociations"
    if ($types.ValueCount -lt 42) { throw 'Missing supported formats' }
    foreach ($ext in $types.GetValueNames()) {
        if ($types.GetValue($ext) -ne 'Hamza.Media' -or 'Hamza.Media' -notin (Get-Item "$hive\Software\Classes\$ext\OpenWithProgids").GetValueNames()) { throw "Missing Open With $ext" }
    }
    $cmd = (Get-Item "$hive\Software\Classes\Hamza.Media\shell\open\command").GetValue('')
    if ($cmd -ne ('"'+$target+'" "%1"')) { throw "Wrong command $cmd" }
    foreach ($folder in $folders) {
        $links = @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath($folder)) -Filter "$name.lnk" -Recurse -File)
        if ($links.Count -ne 1) { throw "Missing or duplicate shortcut in $folder" }
        Test-Launch $links[0].FullName
    }
    $mp3 = (Resolve-Path 'samples/Hamza audio check.mp3').Path
    Test-Launch $target ('"'+$mp3+'"')
    if (Test-Path samples/sample.mp4) { Test-Launch $target ('"'+(Resolve-Path samples/sample.mp4).Path+'"') }
    $updates = Join-Path $env:LOCALAPPDATA 'com.hamza.player\updates'
    New-Item -ItemType Directory -Force -Path $updates | Out-Null
    $partial = Join-Path $updates 'Hamza-Setup-ci.part'
    $cached = Join-Path $updates 'Hamza-Setup-ci.exe'
    $other = Join-Path $updates 'keep-this-file.txt'
    foreach ($fixture in $partial,$cached,$other) { Set-Content -LiteralPath $fixture -Value 'CI' }
    Invoke-Setup $entry.UninstallString.Trim('"') "/S /$mode"
    if ((Test-Path $target) -or (Test-Path $key) -or (Test-Path $cap) -or (Test-Path "$hive\Software\Classes\Hamza.Media")) { throw "Uninstall left files or registrations for $mode" }
    if ((Test-Path $partial) -or (Test-Path $cached) -or !(Test-Path $other)) { throw "Incorrect cache cleanup for $mode" }
    Remove-Item -LiteralPath $other
    Write-Host "Verified uninstall and selective update cache cleanup $mode"
}
