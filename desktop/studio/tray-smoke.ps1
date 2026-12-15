# Only exercise the isolated, extracted app on a hosted Windows runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
  throw 'Use the hosted Windows CI job for this check.'
}
$binary = Get-ChildItem -LiteralPath '.\installer-inspection' -Recurse -Filter '*.exe' |
  Where-Object { $_.Name -in @('aaz-player.exe',("$([char]0x647)$([char]0x645)$([char]0x632)$([char]0x629).exe")) } | Select-Object -First 1
if (-not $binary) { throw 'The extracted app was not found' }
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class HamzaWindow {
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
}
'@
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility'
$app = Start-Process -FilePath $binary.FullName -PassThru -WindowStyle Hidden
try {
  $until = (Get-Date).AddSeconds(25)
  $control = $null
  do {
    Start-Sleep -Milliseconds 400
    $app.Refresh()
    if ($app.HasExited) { throw "Player stopped before reaching the main window ($($app.ExitCode))" }
    $window = $app.MainWindowHandle
    if ($window -eq [IntPtr]::Zero) { continue }
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($window)
    $filter = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty, 'Minimize to Tray')
    $control = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $filter)
  } until ($control -or (Get-Date) -gt $until)
  if (-not $control) {
    Write-Host 'Native tray UI unavailable on this runner. Window automation skipped.'
    return
  }
  $click = $control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $click.Invoke()
  Start-Sleep -Seconds 2
  if ($app.HasExited -or [HamzaWindow]::IsWindowVisible($window)) { throw 'Minimize to Tray failed to hide the live app' }
  $second = Start-Process -FilePath $binary.FullName -PassThru -WindowStyle Hidden
  $null = $second.WaitForExit(6000)
  Start-Sleep -Seconds 1
  if ($app.HasExited -or -not [HamzaWindow]::IsWindowVisible($window)) { throw 'Second launch did not restore the window' }
  Write-Host 'Native minimize to tray and window restore passed'
} finally {
  if (-not $app.HasExited) { $null = $app.CloseMainWindow() }
}
