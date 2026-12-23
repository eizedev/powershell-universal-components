#Requires -Version 7.4
# The pages of PowerShellUniversal.Component.Survey.Demo outside PSU, for the SurveyDemo*.Tests.ps1 files: dot-source
# it in BeforeAll and call Remove-SurveyDemoStub in AfterAll. The survey module is the real one, the PSU commands
# the app uses are stubs.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'PSU hands $EventData to a handler; here the test does')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'A helper of the tests')]
param()

. (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
$script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
$script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey.Demo'
$script:survey = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psm1') -Force -PassThru
& $script:survey { $Script:AssetId = 'asset-under-test' }

# what PSU provides: $Session; the stubs hand on what the tests read, New-UDSurvey is the real one
if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
# as PSU's own commands they return hashtables; New-UDElement writes into the attributes it gets
function global:New-UDElement { param($Tag, $Attributes, $Content) if ($Attributes) { $Attributes['className'] = '' }; & $Content | ForEach-Object { $_ -is [string] ? @{ type = 'element'; text = $_ } : $_ } }
function global:New-UDAlert { param($Severity, $Text) @{ type = 'mu-alert'; text = "$($Severity): $Text" } }
foreach ($name in 'New-UDTypography', 'New-UDButton') { Set-Item -Path "function:global:$name" -Value { } }
foreach ($name in 'New-UDExpansionPanelGroup', 'New-UDExpansionPanel') { Set-Item -Path "function:global:$name" -Value { param($Title, $Children) & $Children } }
function global:New-UDSyntaxHighlighter { param($Code, $Language) @{ code = $Code; language = $Language } }

$script:app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
$script:forms = @{}
# what the panel "Code of this example" shows
$script:codes = @{}
foreach ($page in $script:app.Pages) {
    $shown = . $page.Content | Where-Object { $_ -is [hashtable] }
    $script:forms[$page.Name] = $shown | Where-Object type -EQ 'ud-survey'
    $script:codes[$page.Name] = @($shown | Where-Object { $_.ContainsKey('code') })
}
# what a handler sends back for these answers: an error as "field: message", else the text it shows
function script:Send-Answer {
    param($Form, $Handler, $Answers, $CurrentStep)
    $global:EventData = [pscustomobject]@{ Context = $Answers | ConvertTo-Json -Depth 5 | ConvertFrom-Json; CurrentStep = $CurrentStep }
    # made again here, as PSU does from its text: a script the module wraps would only see the module's variables
    & ([scriptblock]::Create($script:forms[$Form].$Handler.ScriptBlock.ToString())) | ForEach-Object { $_.text ?? "$($_.field): $($_.message)" }
}
function global:New-UDSelectOption { param($Name, $Value) [pscustomobject]@{ name = $Name; value = $Value } }
# a list script is wrapped in the module's scope, which sees the app's tables only when they are global
foreach ($table in 'clusters', 'images', 'datastores', 'serverSizes') { Set-Variable -Scope Global -Name $table -Value (Get-Variable -Name $table -ValueOnly) }
# the values a field's list offers for these answers; $Item is the entry of a repeating group
function script:Get-ListValue {
    param($Form, $Field, $Answers, $Item)
    $global:EventData = [pscustomobject]@{ Context = [pscustomobject]$Answers; Item = [pscustomobject]$Item }
    $list = $script:forms[$Form].lists | ConvertFrom-Json | Where-Object field -EQ $Field
    & $script:forms[$Form].($list.prop).ScriptBlock | ConvertFrom-Json | ForEach-Object { $_ -is [string] ? $_ : $_.value }
}
function script:Get-ServerAnswer {
    @{
        environment = 'Production'; change = 'CHG0041872'; owner = 'team@example.com'; vcenter = 'vc-lab'; image = 'Debian 13'
        cluster = 'LAB-01'; name = 'srv-app07'; cpu = 4; memory = 16; backup = $true; keep = 30
        disks = @(@{ size = 60; datastore = 'lab-hdd-01' })
    }
}
function script:Get-OrderAnswer {
    @{
        owner   = 'team@example.com'
        servers = @(
            @{ name = 'srv-app07'; environment = 'Test'; size = 'Small' }
            @{ name = 'srv-app08'; environment = 'Production'; size = 'Extra large'; window = 'Sunday morning' }
        )
    }
}
function script:Get-PersonAnswer {
    @{ name = 'Robin Example'; start = '2027-02-01'; contract = 'Employee'; place = 'Office'; laptop = 'MacBook Pro'; applications = @('CRM', 'Wiki') }
}

function script:Remove-SurveyDemoStub {
    foreach ($name in 'New-UDApp', 'New-UDPage', 'New-UDElement', 'New-UDAlert', 'New-UDTypography', 'New-UDButton', 'New-UDSelectOption', 'New-UDExpansionPanelGroup', 'New-UDExpansionPanel', 'New-UDSyntaxHighlighter') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
    Remove-Variable -Scope Global -Name clusters, images, datastores, serverSizes -ErrorAction Ignore
    Remove-PSDrive -Name Session -ErrorAction Ignore
}
