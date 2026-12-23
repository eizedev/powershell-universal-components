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
        foreach ($file in Get-ChildItem -Path (Join-Path $script:demo 'Apps' '*.ps1')) {
            $errors = $null
            [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$null, [ref]$errors) | Out-Null
            $errors | Should -BeNullOrEmpty -Because $file.Name
        }
    }
    It 'is built with its data files and links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Survey.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.Survey\.Demo/Apps/Showcase\.ps1\)'
        foreach ($file in 'Showcase.ps1', 'Server.ps1', 'Onboarding.ps1', 'Incident.ps1', 'Server.Data.ps1', 'Onboarding.Data.ps1', 'Incident.Data.ps1', 'onboarding-form.csv', 'incident-form.json') { Join-Path $built.FullName 'Apps' $file | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            # what PSU provides: $Session; the stubs hand on what the tests read, New-UDSurvey is the real one
            if (-not (Get-PSDrive -Name Session -ErrorAction Ignore)) { New-PSDrive -Name Session -PSProvider Variable -Root '' -Scope Global | Out-Null }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            function global:New-UDElement { param($Tag, $Attributes, $Content) & $Content }
            function global:New-UDAlert { param($Severity, $Text) "$($Severity): $Text" }
            foreach ($name in 'New-UDTypography', 'New-UDButton') { Set-Item -Path "function:global:$name" -Value { } }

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
            function global:New-UDSelectOption { param($Name, $Value) [pscustomobject]@{ name = $Name; value = $Value } }
            # a list script is wrapped in the module's scope, which sees the app's tables only when they are global
            foreach ($table in 'clusters', 'images', 'datastores') { Set-Variable -Scope Global -Name $table -Value (Get-Variable -Name $table -ValueOnly) }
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
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'New-UDElement', 'New-UDAlert', 'New-UDTypography', 'New-UDButton', 'New-UDSelectOption') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
            Remove-Variable -Scope Global -Name clusters, images, datastores -ErrorAction Ignore
            Remove-PSDrive -Name Session -ErrorAction Ignore
        }

        It 'is the app the module function returns, with one form per page' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Survey.Demo.psm1') -Force -PassThru
            try { (New-UDSurveyShowcase).Pages.Name | Should -Be 'Server', 'Onboarding', 'Incident review' } finally { Remove-Module $module }
            foreach ($page in $script:app.Pages) { $script:forms[$page.Name] | Should -HaveCount 1 -Because $page.Name }
        }
        It 'takes a complete server request and shows the checked answers with their types' {
            $shown = Send-Answer Server onFinish (Get-ServerAnswer)
            $shown[0] | Should -Be 'success: srv-app07 on LAB-01 is requested.'
            $request = $shown[-1] | ConvertFrom-Json
            $request.disks[0].datastore | Should -Be 'lab-hdd-01'
            $request.cpu | Should -Be 4
            $request.backup | Should -BeTrue
        }
        It 'refuses a request whose <Field> is <Because>' -ForEach @(
            foreach ($field in 'environment', 'change', 'owner', 'vcenter', 'image', 'cluster', 'name', 'cpu', 'memory', 'disks', 'keep') {
                @{ Field = $field; Value = @(); Because = 'an empty list' }
                @{ Field = $field; Value = $null; Because = 'missing' }
            }
            foreach ($wrong in @{ environment = 'Everywhere' }, @{ change = 'soon' }, @{ owner = 'nobody' }, @{ vcenter = 'vc-none' }, @{ cluster = 'BE-GEN-01' },
                @{ name = 'srv-web01' }, @{ cpu = 3 }, @{ memory = 4096 }, @{ keep = 99999 }, @{ neededBy = '1999-01-01' }, @{ neededBy = 'whenever' }, @{ datacenter = 'Berlin East' },
                # offered in Berlin, not in the lab
                @{ image = 'Windows Server 2025' }) {
                foreach ($field in $wrong.Keys) { @{ Field = $field; Value = $wrong[$field]; Because = "'$($wrong[$field])'" } }
            }
            @{ Field = 'owner'; Value = @('team@example.com', 'more'); Because = 'a list' }
            @{ Field = 'name'; Value = @('srv-app07', 'srv-app08'); Because = 'a list' }
        ) {
            $answers = Get-ServerAnswer
            $answers[$Field] = $Value
            # a datacenter that is not the lab's leaves no cluster to choose from
            $at = $Field -eq 'datacenter' ? 'cluster' : $Field
            $shown = @(Send-Answer Server onFinish $answers)
            $shown | Should -Not -BeLike 'success:*'
            @($shown | Where-Object { $_ -match "^$at(\[|:)" }) | Should -HaveCount 1
        }
        It 'adds up the disks on one datastore, and takes one to four of a sensible size' {
            $answers = Get-ServerAnswer
            $answers.disks = @(@{ size = 300; datastore = 'lab-hdd-01' }, @{ size = 200; datastore = 'lab-hdd-01' })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[1].datastore: The disks need 500 GB there, 400 GB are free.'
            $answers.disks = @(@{ size = 5; datastore = 'lab-hdd-01' }, @{ size = 50; datastore = 'be-gen-ssd-01' }, @{ size = @(); datastore = @() })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[0].size: A disk has 10 to 4000 GB.', 'disks[1].datastore: Choose a datastore from the list.', 'disks[2].size: A disk has 10 to 4000 GB.'
        }
        It 'offers the datacenters, clusters and datastores of the answers, and no datacenter for the lab' {
            Get-ListValue Server datacenter @{ vcenter = 'vc-berlin' } | Should -Be 'Berlin East', 'Berlin West'
            Get-ListValue Server datacenter @{ vcenter = 'vc-lab' } | Should -BeNullOrEmpty
            Get-ListValue Server cluster @{ vcenter = 'vc-lab' } | Should -Be 'LAB-01'
            Get-ListValue Server cluster @{ vcenter = 'vc-berlin'; datacenter = 'Berlin East' } | Should -Be 'BE-GEN-01', 'BE-SQL-01'
            Get-ListValue Server image @{ vcenter = 'vc-lab' } | Should -Be 'Ubuntu 24.04 LTS', 'Debian 13'
            Get-ListValue Server datastore @{ cluster = 'BE-GEN-01' } @{ size = 2000 } | Should -Be 'be-gen-hdd-01'
        }
        It 'keeps no script block in a variable of the app, which readers at the same time would share' {
            foreach ($file in Get-ChildItem -Path (Join-Path $script:demo 'Apps' '*.ps1')) {
                $ast = [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$null, [ref]$null)
                $kept = $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.AssignmentStatementAst] -and $args[0].Right.Find({ $args[0] -is [System.Management.Automation.Language.CommandExpressionAst] -and $args[0].Expression -is [System.Management.Automation.Language.ScriptBlockExpressionAst] }, $false) }, $true)
                @($kept).Extent.Text | Should -BeNullOrEmpty -Because $file.Name
            }
        }
        It 'shows the datacenter step as the page builds it' {
            $datacenterStep | Should -Match '^New-UDSurveyStep -Name datacenter'
            $datacenterStep | Should -Match '-HideWhenEmpty'
        }
        It 'keeps the draft with every step and with the review, and only for a step it knows' {
            # dot-sourced: the stub $Session keeps the draft in this scope
            $form = $script:forms.Server
            $context = Get-ServerAnswer | ConvertTo-Json -Depth 5 | ConvertFrom-Json
            $Session:SurveyShowcaseDraft = $null
            $global:EventData = [pscustomobject]@{ Context = $context; CurrentStep = 'nowhere' }
            . $form.onStepChange.ScriptBlock
            $Session:SurveyShowcaseDraft | Should -BeNullOrEmpty
            $global:EventData = [pscustomobject]@{ Context = $context; CurrentStep = 'machine' }
            . $form.onStepChange.ScriptBlock
            $Session:SurveyShowcaseDraft.Step | Should -Be 'machine'
            # the review opens after the check of the last step
            $global:EventData = [pscustomobject]@{ Context = $context; CurrentStep = 'storage' }
            . $form.onValidateStep.ScriptBlock
            $Session:SurveyShowcaseDraft.Step | Should -Be 'storage'
            ($Session:SurveyShowcaseDraft.Answers | ConvertFrom-Json).disks | Should -HaveCount 1
            $null = . $form.onFinish.ScriptBlock
            $Session:SurveyShowcaseDraft | Should -BeNullOrEmpty
        }

        Context 'Onboarding' {
            BeforeEach {
                $script:person = @{ name = 'Robin Example'; start = '2027-02-01'; contract = 'Employee'; place = 'Office'; laptop = 'MacBook Pro'; applications = @('CRM', 'Wiki') }
            }
            It 'takes complete answers' {
                $shown = Send-Answer Onboarding onFinish $script:person
                $shown[0] | Should -Be 'success: Robin Example is announced.'
                ($shown[-1] | ConvertFrom-Json).applications | Should -Be 'CRM', 'Wiki'
            }
            It 'drops the answer to a field that does not apply' {
                $script:person.company = 'Example Ltd'
                (Send-Answer Onboarding onFinish $script:person)[-1] | Should -Not -Match 'company'
            }
            It 'refuses <Answers> at <Field>' -ForEach @(
                @{ Field = 'name'; Answers = @{ name = '' } }
                @{ Field = 'name'; Answers = @{ name = @() } }
                @{ Field = 'name'; Answers = @{ name = @('x', 'y') } }
                @{ Field = 'start'; Answers = @{ start = 'whenever' } }
                @{ Field = 'contract'; Answers = @{ contract = @('Employee', 'External') } }
                @{ Field = 'applications'; Answers = @{ applications = @('CRM', 'Payroll') } }
                @{ Field = 'mobile'; Answers = @{ mobile = '030 123' } }
                @{ Field = 'mobile'; Answers = @{ mobile = @('+49 30 1234567', 'junk') } }
                @{ Field = 'admin'; Answers = @{ admin = 'perhaps' } }
                @{ Field = 'company'; Answers = @{ contract = 'External'; until = '2027-12-31' } }
                @{ Field = 'until'; Answers = @{ contract = 'External'; company = 'Example Ltd' } }
                @{ Field = 'monitors'; Answers = @{ place = 'Both' } }
                @{ Field = 'reason'; Answers = @{ admin = $true } }
            ) {
                foreach ($key in $Answers.Keys) { $script:person[$key] = $Answers[$key] }
                $shown = @(Send-Answer Onboarding onFinish $script:person)
                $shown | Should -HaveCount 1
                $shown[0] | Should -BeLike "$($Field): *"
            }
            It 'treats NULL in the rows of a database as an empty cell, in the form and in the check' {
                . $onboardingData
                $table = [System.Data.DataTable]::new()
                foreach ($column in 'Step', 'Name', 'Label', 'Type', 'Options', 'VisibleIf', 'Pattern', 'PatternMessage', 'HelperText') { [void]$table.Columns.Add($column, [string]) }
                foreach ($column in 'Required', 'SameLine') { [void]$table.Columns.Add($column, [bool]) }
                $row = $table.NewRow()
                foreach ($cell in @{ Step = 'Person'; Name = 'name'; Label = 'Full name'; Type = 'Text'; Required = $true }.GetEnumerator()) { $row[$cell.Key] = $cell.Value }
                $table.Rows.Add($row)
                $fields = @(ConvertTo-FormField $table.Rows)
                { New-UDSurvey -Content { $fields | Select-Object -ExcludeProperty Step | New-UDSurveyField } } | Should -Not -Throw
                (Test-FormAnswer -Field $fields -Answers ([pscustomobject]@{ name = 'Robin' })).Problem | Should -BeNullOrEmpty
                (Test-FormAnswer -Field $fields -Answers ([pscustomobject]@{})).Problem | Should -Be 'Full name is missing.'
            }
            It 'reads the rows when the page opens: a new row is a new field' {
                $saved = $onboardingFile
                try {
                    $onboardingFile = Join-Path $TestDrive 'rows.csv'
                    @(Get-Content -LiteralPath $saved) + 'Access,badge,Badge number,Text,,,,,,,' | Set-Content -LiteralPath $onboardingFile
                    $form = . ($script:app.Pages | Where-Object Name -EQ 'Onboarding').Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-survey' }
                    $form.definition | Should -Match 'Badge number'
                } finally { $onboardingFile = $saved }
            }
        }

        It 'refuses an incident review with <Field> as <Value>' -ForEach @(
            @{ Field = 'service'; Value = 'Payroll' }
            @{ Field = 'service'; Value = @() }
            @{ Field = 'severity'; Value = 9 }
            @{ Field = 'severity'; Value = @() }
            @{ Field = 'customers'; Value = @() }
            @{ Field = 'action'; Value = $null }
            @{ Field = 'timeline'; Value = @() }
            @{ Field = 'timeline'; Value = @(@{ time = 'noon'; event = 'Alert' }) }
            @{ Field = 'timeline'; Value = @(@{ time = '09:10'; event = 'Alert'; source = 'Nobody' }) }
            @{ Field = 'prevention'; Value = @('More coffee') }
        ) {
            $answers = @{ service = 'Mail'; severity = 4; customers = 'All, by mail.'; action = 'Test it.'; timeline = @(@{ time = '09:10'; event = 'Alert' }); prevention = @('A tested rollback') }
            (Send-Answer 'Incident review' onFinish $answers)[0] | Should -Be 'success: The review of Mail is complete.'
            $answers[$Field] = $Value
            $shown = @(Send-Answer 'Incident review' onFinish $answers)
            $shown | Should -HaveCount 1
            $shown[0] | Should -BeLike "$($Field): *"
        }
    }
}

AfterAll {
    Remove-Variable -Scope Global -Name EventData -ErrorAction Ignore
}
