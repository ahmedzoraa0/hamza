# Only exercise the isolated, extracted app on a hosted Windows runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
  throw 'Use the hosted Windows CI job for this check.'
}
$binary = Get-ChildItem -LiteralPath '.\installer-inspection' -Recurse -Filter '*.exe' |
  Where-Object { $_.Name -eq 'Hamza.exe' } | Select-Object -First 1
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
$song = (Resolve-Path 'samples/Hamza audio check.mp3').Path
$app = Start-Process -FilePath $binary.FullName -ArgumentList ('"'+$song+'"') -PassThru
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
    if (!$control) {
      $arabic = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty, 'تصغير بجوار الساعة')
      $control = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $arabic)
    }
  } until ($control -or (Get-Date) -gt $until)
  if (-not $control) {
    throw 'Minimize to Tray control missing'
  }
  $until = (Get-Date).AddSeconds(18)
  do {
    Start-Sleep -Milliseconds 350
    $items = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
    $loaded = $items | Where-Object { $_.Current.Name -like '*Hamza audio check*' } | Select-Object -First 1
  } until ($loaded -or (Get-Date) -gt $until)
  if (!$loaded) { throw 'The MP3 launch argument did not reach the visible player' }
  Write-Host 'Verified audio filename in the running WebView2 player'
  $click = $control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $click.Invoke()
  Start-Sleep -Seconds 2
  if ($app.HasExited -or [HamzaWindow]::IsWindowVisible($window)) { throw 'Minimize to Tray failed to hide the live app' }
  $second = Start-Process -FilePath $binary.FullName -ArgumentList ('"'+(Resolve-Path samples/sample.mp4).Path+'"') -PassThru
  $null = $second.WaitForExit(6000)
  Start-Sleep -Seconds 1
  if ($app.HasExited -or -not [HamzaWindow]::IsWindowVisible($window)) { throw 'Second launch did not restore the window' }
  Write-Host 'Native minimize to tray and window restore passed'
} finally {
  if (-not $app.HasExited) { $null = $app.CloseMainWindow(); if (!$app.WaitForExit(3000)) { $app.Kill() } }
}
