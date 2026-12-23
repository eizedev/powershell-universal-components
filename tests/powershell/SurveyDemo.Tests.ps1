#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Survey.Demo outside PSU: its manifest, its build and its
# pages, drawn with the real New-UDSurvey and stubs for the PSU commands the app uses.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'PSU hands $EventData to a handler; here the test does')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey.Demo'
    $script:survey = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psm1') -Force -PassThru
    & $script:survey { $Script:AssetId = 'asset-under-test' }
}

Describe 'Survey demo module' {
    It 'exports New-UDSurveyShowcase, requires a survey module that exists, and its app parses' {
        # read as data: Test-ModuleManifest would need the survey module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.Survey.Demo.psd1')
        $manifest.FunctionsToExport | Should -Contain 'New-UDSurveyShowcase'
        # the minimum version the demo asks for must exist: raise it when the showcase uses a new feature
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.Survey'
        $required | Should -Not -BeNullOrEmpty
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
        $errors = $null
        [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' 'Showcase.ps1'), [ref]$null, [ref]$errors) | Out-Null
        $errors | Should -BeNullOrEmpty
    }
    It 'is built with its data files and links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Survey.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.Survey\.Demo/Apps/Showcase\.ps1\)'
        foreach ($file in 'Showcase.ps1', 'onboarding-form.csv', 'incident-form.json') { Join-Path $built.FullName 'Apps' $file | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            # what PSU provides: $Session; the stubs hand on what the tests read, New-UDSurvey is the real one
            if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            function global:New-UDElement { param($Tag, $Attributes, $Content) & $Content }
            function global:New-UDAlert { param($Severity, $Text) "$($Severity): $Text" }
            foreach ($name in 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'New-UDTableColumn') { Set-Item -Path "function:global:$name" -Value { } }

            $script:app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:forms = @{}
            foreach ($page in $script:app.Pages) {
                $script:forms[$page.Name] = . $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-survey' }
            }
            # what a handler sends back for these answers: an error as "field: message", else the text it shows
            function script:Send-Answer {
                param($Form, $Handler, $Answers, $CurrentStep)
                $global:EventData = [pscustomobject]@{ Context = $Answers | ConvertTo-Json -Depth 5 | ConvertFrom-Json; CurrentStep = $CurrentStep }
                & $script:forms[$Form].$Handler.ScriptBlock | ForEach-Object { $_ -is [string] ? $_ : "$($_.field): $($_.message)" }
            }
            function script:Get-ServerAnswer {
                @{
                    environment = 'Production'; change = 'CHG0041872'; owner = 'team@example.com'; vcenter = 'vc-lab'; image = 'Debian 13'
                    cluster = 'LAB-01'; name = 'srv-app07'; cpu = 4; memory = 16; backup = $true; keep = 30
                    disks = @(@{ size = 60; datastore = 'lab-hdd-01' })
                }
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'New-UDElement', 'New-UDAlert', 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'New-UDTableColumn') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
            Remove-PSDrive -Name Session -ErrorAction Ignore
        }

        It 'is the app the module function returns, with one form per page' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Survey.Demo.psm1') -Force -PassThru
            try { (New-UDSurveyShowcase).Pages.Name | Should -Be 'Server', 'Onboarding', 'Incident review' } finally { Remove-Module $module }
            foreach ($page in $script:app.Pages) { $script:forms[$page.Name] | Should -HaveCount 1 -Because $page.Name }
        }
        It 'takes a complete server request and shows the answers PowerShell received' {
            $shown = Send-Answer Server onFinish (Get-ServerAnswer)
            $shown[0] | Should -Be 'success: srv-app07 on LAB-01 is requested.'
            ($shown[-1] | ConvertFrom-Json).disks[0].datastore | Should -Be 'lab-hdd-01'
        }
        It 'refuses a request with <Field> the form does not offer' -ForEach @(
            @{ Field = 'environment'; Value = 'Everywhere' }
            @{ Field = 'change'; Value = 'soon' }
            @{ Field = 'owner'; Value = 'nobody' }
            @{ Field = 'vcenter'; Value = 'vc-none' }
            @{ Field = 'image'; Value = 'Windows Server 2025' }   # offered in Berlin, not in the lab
            @{ Field = 'cluster'; Value = 'BE-GEN-01' }
            @{ Field = 'name'; Value = 'srv-web01' }
            @{ Field = 'cpu'; Value = 3 }
            @{ Field = 'memory'; Value = 4096 }
        ) {
            $answers = Get-ServerAnswer
            $answers[$Field] = $Value
            Send-Answer Server onFinish $answers | Should -Contain "$($Field): $(@{
                environment = 'Choose an environment.'; change = 'CHG and seven digits.'; owner = 'An email address.'
                vcenter = 'Choose a vCenter of the list.'; image = 'Choose an operating system of the list.'
                cluster = 'Choose a cluster of the list.'; name = 'This name is taken. Choose another one.'
                cpu = 'Choose a number of CPUs.'; memory = '8 to 128 GB.'
            }[$Field])"
        }
        It 'adds up the disks on one datastore, and takes one to four of a sensible size' {
            $answers = Get-ServerAnswer
            $answers.disks = @(@{ size = 300; datastore = 'lab-hdd-01' }, @{ size = 200; datastore = 'lab-hdd-01' })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[1].datastore: The disks need 500 GB there, 400 GB are free.'
            $answers.disks = @(@{ size = 5; datastore = 'lab-hdd-01' }, @{ size = 50; datastore = 'be-gen-ssd-01' })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[0].size: A disk has 10 to 4000 GB.', 'disks[1].datastore: Choose a datastore of the cluster.'
            $answers.disks = @()
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks: A server has one to four disks.'
        }
        It 'checks onboarding answers by the rows of the CSV file' {
            $answers = @{ name = 'Robin Example'; start = '2027-02-01'; contract = 'Employee'; place = 'Office'; laptop = 'MacBook Pro'; applications = @('CRM', 'Wiki') }
            (Send-Answer Onboarding onFinish $answers)[0] | Should -Be 'success: Robin Example is announced.'
            $answers.name = ''
            $answers.applications = @('CRM', 'Payroll')
            $answers.mobile = '030 123'
            Send-Answer Onboarding onFinish $answers | Should -Be 'name: Full name is missing.', 'applications: Choose from the list.', 'mobile: Start with + and the country code.'
        }
        It 'checks the service and the rating of an incident review' {
            (Send-Answer 'Incident review' onFinish @{ service = 'Mail'; severity = 2 })[0] | Should -Be 'success: The review of Mail is complete.'
            Send-Answer 'Incident review' onFinish @{ service = 'Payroll'; severity = 2 } | Should -Be 'service: Choose a service of the list.'
            Send-Answer 'Incident review' onFinish @{ service = 'Mail'; severity = 9 } | Should -Be 'severity: Choose 1 to 5.'
        }
    }
}

AfterAll {
    Remove-Variable -Scope Global -Name EventData -ErrorAction Ignore
}
