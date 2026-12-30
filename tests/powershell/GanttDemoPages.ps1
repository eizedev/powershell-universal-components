#Requires -Version 7.4
# The pages of PowerShellUniversal.Component.Gantt.Demo outside PSU, for GanttDemo.Tests.ps1 and GanttDemoPlan.Tests.ps1:
# drawn with the real New-UDGantt and stubs for the PSU commands the app uses. Dot-source it in BeforeAll, and call
# Clear-GanttDemoPage in AfterAll.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

. (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
$script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
$script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt.Demo'
$script:gantt = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'PowerShellUniversal.Component.Gantt.psm1') -Force -PassThru
& $script:gantt { $Script:AssetId = 'asset-under-test' }

# what PSU provides: $Session; the stubs draw nothing, New-UDGantt is the real one
if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
function global:New-UDTypography { param($Text) $Text }
function global:New-UDElement { param($Content) & $Content }
function global:Show-UDModal { param($Header, $Content) $global:GanttDemoWindow = @(& $Header) + @(& $Content) }
function global:Invoke-UDRedirect { param($Url) $global:GanttDemoWindow = $Url }
foreach ($name in 'Show-UDToast', 'Invoke-UDJavaScript', 'New-UDButton', 'New-UDTableColumn', 'New-UDDynamic', 'Sync-UDElement') { Set-Item -Path "function:global:$name" -Value { } }
function global:New-UDTable { param($Id, $Data) @{ Table = $Id; Data = $Data } }
& $script:gantt { function script:Set-UDElement { param($Id, $Properties) $global:GanttDemoSent = @{ Id = $Id; Properties = $Properties } } }
$script:app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
$script:charts = @{}
foreach ($page in $script:app.Pages) {
    # dot-sourced: the stub $Session keeps the plan in this scope, where the tests read it
    $script:charts[$page.Name] = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-gantt' }
}
$script:plan = $Session:GanttMigration
function script:Invoke-Handler($Chart, [string]$Name, [hashtable]$Data) {
    $global:EventData = [pscustomobject]$Data
    . $Chart[$Name].ScriptBlock
}
# one entry of $EventData.changes, with the values a task has now
function script:Change([string]$Id, [hashtable]$With = @{}) {
    $task = $script:plan.Tasks[$Id]
    $siblings = @($script:plan.Tasks.Values | Where-Object Parent -EQ $task.Parent | Sort-Object Order)
    $now = @{
        id = $Id; title = $task.Title; type = $task.Type; kind = $task.Kind; parent = $task.Parent; progress = $task.Progress; index = $siblings.IndexOf($task)
        start = $task.Start.ToString('yyyy-MM-dd'); end = $task.End ? $task.End.ToString('yyyy-MM-dd') : $null
    }
    foreach ($key in $With.Keys) { $now[$key] = $With[$key] }
    [pscustomobject]$now
}

function script:Clear-GanttDemoPage {
    foreach ($name in 'New-UDApp', 'New-UDPage', 'Show-UDToast', 'New-UDTypography', 'New-UDElement', 'New-UDButton', 'New-UDTableColumn', 'New-UDTable', 'New-UDDynamic', 'Sync-UDElement', 'Show-UDModal', 'Invoke-UDRedirect', 'Invoke-UDJavaScript') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
    & $script:gantt { Remove-Item -Path 'function:Set-UDElement' -ErrorAction Ignore }
    Remove-Variable -Scope Global -Name GanttDemoSent, GanttDemoWindow, EventData -ErrorAction Ignore
    Remove-PSDrive -Name Session -ErrorAction Ignore
}
