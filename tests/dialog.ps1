param(
    [Parameter(Mandatory)][int]$BrowserPid,
    [Parameter(Mandatory)][string]$ProfilePath,
    [Parameter(Mandatory)][ValidateSet('tabs','notifications','browsingData','origin')][string]$Kind,
    [Parameter(Mandatory)][ValidateSet('Permitir','Negar')][string]$Decision
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$base = [IO.Path]::GetTempPath()
$profileRoot = [IO.Path]::GetDirectoryName($ProfilePath)
if ([IO.Path]::GetDirectoryName($profileRoot) -ne $base.TrimEnd('\') -or
    [IO.Path]::GetFileName($profileRoot) -notmatch '^blue-auto-refresh-[A-Za-z0-9]{6}$' -or
    [IO.Path]::GetFileName($ProfilePath) -ne 'profile') { throw 'Perfil inesperado' }
$instance = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$BrowserPid AND Name='brave.exe'"
if (!$instance -or !$instance.CommandLine.Contains("--user-data-dir=$ProfilePath") -or
    !$instance.CommandLine.Contains('--remote-debugging-pipe') -or
    !$instance.CommandLine.Contains('--load-extension=' + (Resolve-Path -LiteralPath "$PSScriptRoot\..\extension").Path)) {
    throw 'O processo nao e o Brave deste laboratorio'
}

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class LabWindows {
    private delegate bool Callback(IntPtr hwnd, IntPtr context);
    [DllImport("user32.dll")] private static extern bool EnumThreadWindows(uint id, Callback cb, IntPtr p);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    public static List<IntPtr> Visible(uint id) {
        var result = new List<IntPtr>();
        EnumThreadWindows(id, (h,p) => { if (IsWindowVisible(h)) result.Add(h); return true; }, IntPtr.Zero);
        return result;
    }
}
'@
# Não envia teclas, não usa a janela em foco e não fotografa a área de trabalho.
$dialogTitle = 'A extensão "Blue Auto Refresh" solicitou permissões adicionais.'
$expected = @{
    tabs = 'histórico de navegação'
    notifications = 'notifica'
    browsingData = 'dados de navegação'
    origin = '127\.0\.0\.1'
}
$process = Get-Process -Id $BrowserPid
$scope = [System.Windows.Automation.TreeScope]::Descendants
$deadline = [DateTime]::UtcNow.AddSeconds(4)
do {
    foreach ($thread in $process.Threads) {
        foreach ($handle in [LabWindows]::Visible($thread.Id)) {
            $window = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
            if (!$window -or $window.Current.ProcessId -ne $BrowserPid) { continue }
            if ($window.Current.ClassName -notlike 'Chrome_WidgetWin*') { continue }
            $children = $window.FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition)
            $dialogs = @($children | Where-Object {
                $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Window -and
                $_.Current.Name -ceq $dialogTitle -and $_.Current.ProcessId -eq $BrowserPid
            })
            if ($dialogs.Count -ne 1) { continue }
            $parts = $dialogs[0].FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition)
            $labels = @($parts | Where-Object {
                $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Text -and
                $_.Current.Name -and $_.Current.Name -notin @($dialogTitle, 'Ele poderia:')
            } | ForEach-Object { $_.Current.Name })
            $buttons = @($parts | Where-Object {
                $_.Current.ProcessId -eq $BrowserPid -and $_.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button -and
                $_.Current.Name -cin @('Permitir','Negar')
            })
            if ($labels.Count -ne 1 -or $labels[0] -notmatch $expected[$Kind]) {
                throw ('Aviso inesperado da Blue Auto Refresh: ' + ($labels -join ' / '))
            }
            $button = @($buttons | Where-Object { $_.Current.Name -ceq $Decision })
            if ($buttons.Count -ne 2 -or $button.Count -ne 1 -or !$button[0].Current.IsEnabled) { continue }
            $invoke = $button[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
            $invoke.Invoke()
            [pscustomobject]@{title=$dialogTitle; text=$labels[0]; action=$Decision} | ConvertTo-Json -Compress
            exit 0
        }
    }
    Start-Sleep -Milliseconds 125
} while ([DateTime]::UtcNow -lt $deadline)
throw 'Não foi encontrado um diálogo nativo compatível da Blue Auto Refresh.'
