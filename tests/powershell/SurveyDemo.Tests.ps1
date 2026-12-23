#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Survey.Demo outside PSU: its manifest, its build and its
# pages (SurveyDemoPages.ps1). The page "Server order": SurveyDemoOrder.Tests.ps1. Other rows of the onboarding
# form: SurveyDemoRows.Tests.ps1.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'PSU hands $EventData to a handler; here the test does')]
param()

BeforeAll {
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Survey.Demo'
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
        foreach ($file in 'Showcase.ps1', 'Server.ps1', 'Order.ps1', 'Order.Data.ps1', 'Onboarding.ps1', 'Incident.ps1', 'Server.Data.ps1', 'Onboarding.Data.ps1', 'Incident.Data.ps1', 'Answers.ps1', 'onboarding-form.csv', 'incident-form.json') { Join-Path $built.FullName 'Apps' $file | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll { . (Join-Path $PSScriptRoot 'SurveyDemoPages.ps1') }
        AfterAll { Remove-SurveyDemoStub }

        It 'is the app the module function returns, with one form per page' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Survey.Demo.psm1') -Force -PassThru
            try { (New-UDSurveyShowcase).Pages.Name | Should -Be 'Server', 'Server order', 'Onboarding', 'Incident review' } finally { Remove-Module $module }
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
        It 'takes a date, and leaves out what was not asked' {
            $answers = Get-ServerAnswer
            $answers.neededBy = (Get-Date).AddDays(3).ToString('yyyy-MM-dd')
            $answers.environment = 'Test'
            $answers.backup = $false
            $request = (Send-Answer Server onFinish $answers)[-1] | ConvertFrom-Json
            $request.neededBy | Should -BeOfType [datetime]
            $request.change | Should -Be $null
            $request.keep | Should -Be $null
            $request.backup | Should -BeFalse
            $request.datacenter | Should -Be $null
            $answers.Remove('neededBy')
            ((Send-Answer Server onFinish $answers)[-1] | ConvertFrom-Json).neededBy | Should -Be $null
        }
        It 'saves a draft for exactly the steps of the form' {
            ($script:forms.Server.definition | ConvertFrom-Json).pages.name | Should -Be $serverSteps
        }
        It 'refuses a request whose <Field> is <Because>' -ForEach @(
            foreach ($field in 'environment', 'change', 'owner', 'vcenter', 'image', 'cluster', 'name', 'cpu', 'memory', 'disks', 'keep') {
                @{ Field = $field; Value = @(); Because = 'an empty list' }
                @{ Field = $field; Value = $null; Because = 'missing' }
            }
            foreach ($wrong in @{ environment = 'Everywhere' }, @{ change = 'soon' }, @{ owner = 'nobody' }, @{ vcenter = 'vc-none' }, @{ cluster = 'BE-GEN-01' },
                @{ name = 'srv-web01' }, @{ cpu = 3 }, @{ cpu = '3.6' }, @{ memory = 4096 }, @{ memory = 8.5 }, @{ keep = 99999 }, @{ neededBy = '1999-01-01' }, @{ neededBy = 'whenever' }, @{ datacenter = 'Berlin East' },
                # offered in Berlin, not in the lab
                @{ image = 'Windows Server 2025' }) {
                foreach ($field in $wrong.Keys) { @{ Field = $field; Value = $wrong[$field]; Because = "'$($wrong[$field])'" } }
            }
            @{ Field = 'owner'; Value = @('team@example.com', 'more'); Because = 'a list' }
            @{ Field = 'name'; Value = @('srv-app07', 'srv-app08'); Because = 'a list' }
            @{ Field = 'name'; Value = @('srv-app07'); Because = 'a list of one' }
            @{ Field = 'owner'; Value = @{ is = 'team@example.com' }; Because = 'an object' }
            @{ Field = 'backup'; Value = 'perhaps'; Because = 'neither on nor off' }
            @{ Field = 'backup'; Value = @($true, $true); Because = 'a list' }
            foreach ($junk in $null, '', 0, @()) { @{ Field = 'disks'; Value = @(@{ size = 60; datastore = 'lab-hdd-01' }, $junk); Because = "a list with '$junk'" } }
            @{ Field = 'disks'; Value = @(@{ size = 60; datastore = @('lab-hdd-01', 'more') }); Because = 'a list in an entry' }
            @{ Field = 'disks'; Value = @{ size = 60; datastore = 'lab-hdd-01' }; Because = 'one disk without a list' }
            @{ Field = 'disks'; Value = @(@{ size = 60; datastore = 'LAB-HDD-01' }); Because = 'spelt otherwise' }
            @{ Field = 'backup'; Value = @{}; Because = 'an empty object' }
            @{ Field = 'neededBy'; Value = @{}; Because = 'an empty object' }
            foreach ($other in @{ environment = 'test' }, @{ vcenter = 'VC-LAB' }, @{ image = 'debian 13' }, @{ cluster = 'lab-01' }) {
                foreach ($field in $other.Keys) { @{ Field = $field; Value = $other[$field]; Because = "spelt '$($other[$field])'" } }
            }
        ) {
            $answers = Get-ServerAnswer
            $answers[$Field] = $Value
            # a datacenter that is not the lab's leaves no cluster to choose from
            $at = $Field -eq 'datacenter' ? 'cluster' : $Field
            $shown = @(Send-Answer Server onFinish $answers)
            $shown | Should -Not -BeLike 'success:*'
            @($shown | Where-Object { $_ -match "^$at(\[|:)" }) | Should -HaveCount 1
        }
        It 'refuses an answer that is an object at every field, before any other check: <Form>' -ForEach @(@{ Form = 'Server' }, @{ Form = 'Server order' }, @{ Form = 'Onboarding' }, @{ Form = 'Incident review' }) {
            foreach ($field in ($script:forms[$Form].definition | ConvertFrom-Json).pages.elements) {
                # what the fields with a condition wait for
                $answers = @{ contract = 'External'; place = 'Home'; admin = $true }
                $answers[$field.name] = $field.type -in 'paneldynamic', 'matrixdynamic' ? @(@{ size = @{ a = 1 }; event = @{ a = 1 } }) : @{}
                $shown = @(Send-Answer $Form onFinish $answers)
                @($shown | Where-Object { $_ -match "^$($field.name): This field takes (one answer|a list of choices)" }) | Should -HaveCount 1 -Because $field.name
            }
        }
        It 'adds up the disks on one datastore, and takes one to four of a sensible size' {
            $answers = Get-ServerAnswer
            $answers.disks = @(@{ size = 300; datastore = 'lab-hdd-01' }, @{ size = 200; datastore = 'lab-hdd-01' })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[1].datastore: The disks need 500 GB there, 400 GB are free.'
            $answers.disks = @(@{ size = 5; datastore = 'lab-hdd-01' }, @{ size = 50; datastore = 'be-gen-ssd-01' }, @{ size = @(); datastore = @() })
            Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[0].size: A disk has 10 to 4000 GB, as a whole number.', 'disks[1].datastore: Choose a datastore from the list.', 'disks[2].size: A disk has 10 to 4000 GB, as a whole number.'
        }
        It 'refuses a disk that is no whole number of GB instead of rounding it' {
            $answers = Get-ServerAnswer
            foreach ($size in 9.5, 100.7, '1e2', 'big') {
                $answers.disks = @(@{ size = $size; datastore = 'lab-hdd-01' })
                Send-Answer Server onValidateStep $answers storage | Should -Be 'disks[0].size: A disk has 10 to 4000 GB, as a whole number.'
            }
        }
        It 'offers the datacenters, clusters and datastores of the answers, and no datacenter for the lab' {
            Get-ListValue Server datacenter @{ vcenter = 'vc-berlin' } | Should -Be 'Berlin East', 'Berlin West'
            Get-ListValue Server datacenter @{ vcenter = 'vc-lab' } | Should -BeNullOrEmpty
            Get-ListValue Server cluster @{ vcenter = 'vc-lab' } | Should -Be 'LAB-01'
            Get-ListValue Server cluster @{ vcenter = 'vc-berlin'; datacenter = 'Berlin East' } | Should -Be 'BE-GEN-01', 'BE-SQL-01'
            Get-ListValue Server image @{ vcenter = 'vc-lab' } | Should -Be 'Ubuntu 24.04 LTS', 'Debian 13'
            Get-ListValue Server datastore @{ cluster = 'BE-GEN-01' } @{ size = 2000 } | Should -Be 'be-gen-hdd-01'
            Get-ListValue Server datastore @{ cluster = 'BE-GEN-01' } @{ size = 900.4 } | Should -Be 'be-gen-hdd-01'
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
            $null = . ([scriptblock]::Create($form.onFinish.ScriptBlock.ToString()))
            $Session:SurveyShowcaseDraft | Should -BeNullOrEmpty
        }

        Context 'Onboarding' {
            BeforeEach {
                $script:person = Get-PersonAnswer
            }
            It 'takes complete answers and gives each its type' {
                $script:person.admin = $false
                $shown = Send-Answer Onboarding onFinish $script:person
                $shown[0] | Should -Be 'success: Robin Example is announced.'
                $received = $shown[-1] | ConvertFrom-Json
                $received.applications | Should -Be 'CRM', 'Wiki'
                $received.admin | Should -BeOfType [bool]
                $received.admin | Should -BeFalse
                $received.start | Should -BeOfType [datetime]
                $received.PSObject.Properties.Name | Should -Contain 'mobile'
                $received.mobile | Should -Be $null
            }
            It 'takes numbers as numbers, and an answer only as the row writes it' {
                $script:person.place = 'Home'
                $script:person.monitors = 2
                ((Send-Answer Onboarding onFinish $script:person)[-1] | ConvertFrom-Json).monitors | Should -BeOfType [long]
                $script:person.laptop = 'macbook pro'
                Send-Answer Onboarding onFinish $script:person | Should -Be 'laptop: Choose from the list.'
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
        }

        It 'keeps the layout that all readers share out of the hands of New-UDElement, on the pages and in a result' {
            Send-Answer 'Incident review' onFinish @{ service = 'Mail'; severity = 2; action = 'Test it.'; timeline = @(@{ time = '09:10'; event = 'Alert' }) }
            foreach ($layout in $column, $question, $codeBlock) { $layout.Keys | Should -Not -Contain className }
        }

        It 'shows the code of <Page> as <Language>' -ForEach @(
            @{ Page = 'Server'; Language = 'powershell'; Part = '-HideWhenEmpty' }
            @{ Page = 'Server order'; Language = 'powershell'; Part = 'function Get-OrderNameError' }
            @{ Page = 'Onboarding'; Language = 'csv'; Part = 'contract=External' }
            @{ Page = 'Incident review'; Language = 'json'; Part = '"type": "rating"' }
        ) {
            $script:codes[$Page].language | Should -Contain $Language
            $script:codes[$Page].code -join "`n" | Should -BeLike "*$Part*"
        }

        It 'gives the answers of an incident review their types, and leaves out what was not asked' {
            $answers = @{ service = 'Mail'; severity = 2; customers = 'All, by mail.'; action = 'Test it.'; timeline = @(@{ time = '09:10'; event = 'Alert' }) }
            $review = (Send-Answer 'Incident review' onFinish $answers)[-1] | ConvertFrom-Json
            $review.severity | Should -Be 2
            $review.customers | Should -Be $null
            $review.prevention | Should -Be $null
            $review.timeline[0].source | Should -Be $null
        }
        It 'stops at a definition without a limit that the checks need: <Limit>' -ForEach @(@{ Limit = 'rateMax' }, @{ Limit = 'minRowCount' }, @{ Limit = 'maxRowCount' }, @{ Limit = 'visibleIf' }) {
            Copy-Item -Path (Join-Path $script:demo 'Apps' '*') -Destination $TestDrive -Include Answers.ps1, Incident.Data.ps1
            Get-Content -LiteralPath (Join-Path $script:demo 'Apps' 'incident-form.json') | Where-Object { $_ -notmatch $Limit } | Set-Content -LiteralPath (Join-Path $TestDrive 'incident-form.json')
            { . (Join-Path $TestDrive 'Incident.Data.ps1') } | Should -Throw 'incident-form.json: the checks*'
        }
        It 'stops at a definition with a <What> that the checks do not know, and names it' -ForEach @(
            @{ What = 'question'; Before = '{ "type": "comment", "name": "action"'; Name = 'cause' }
            @{ What = 'column'; Before = '{ "name": "event"'; Name = 'timeline.cause' }
        ) {
            Copy-Item -Path (Join-Path $script:demo 'Apps' '*') -Destination $TestDrive -Include Answers.ps1, Incident.Data.ps1
            $form = Get-Content -LiteralPath (Join-Path $script:demo 'Apps' 'incident-form.json') -Raw
            $form.Replace($Before, "{ `"type`": `"text`", `"name`": `"cause`", `"isRequired`": true }, $Before") | Set-Content -LiteralPath (Join-Path $TestDrive 'incident-form.json')
            { . (Join-Path $TestDrive 'Incident.Data.ps1') } | Should -Throw "incident-form.json: the checks do not know the question $Name.*"
        }
        It 'takes a text and a panel in the definition, and still finds a question inside the panel' {
            Copy-Item -Path (Join-Path $script:demo 'Apps' '*') -Destination $TestDrive -Include Answers.ps1, Incident.Data.ps1
            $form = Get-Content -LiteralPath (Join-Path $script:demo 'Apps' 'incident-form.json') -Raw | ConvertFrom-Json
            $page = $form.pages[0]
            $page.elements = @(@{ type = 'html'; name = 'note'; html = 'Answer all.' }, @{ type = 'panel'; name = 'box'; elements = $page.elements })
            $form | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $TestDrive 'incident-form.json')
            . (Join-Path $TestDrive 'Incident.Data.ps1')
            $severe, $highest | Should -Be 4, 5
            $page.elements[1].elements += @{ type = 'text'; name = 'cause' }
            $form | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath (Join-Path $TestDrive 'incident-form.json')
            { . (Join-Path $TestDrive 'Incident.Data.ps1') } | Should -Throw '*do not know the question cause.*'
        }
        It 'reads a limit of 0 as a limit, and compares the choices of the definition as texts' {
            Copy-Item -Path (Join-Path $script:demo 'Apps' '*') -Destination $TestDrive -Include Answers.ps1, Incident.Data.ps1
            (Get-Content -LiteralPath (Join-Path $script:demo 'Apps' 'incident-form.json') -Raw) -replace '"minRowCount": 1', '"minRowCount": 0' -replace '\["Monitoring".+?\]', '[1, { "value": 2, "text": "Two" }]' -replace '\["An earlier.+?\]', '[1, 2]' |
                Set-Content -LiteralPath (Join-Path $TestDrive 'incident-form.json')
            . (Join-Path $TestDrive 'Incident.Data.ps1')
            $review = [pscustomobject]@{ service = 'Mail'; severity = 1; action = 'Test it.'; prevention = @(2, 1) }
            Get-ReviewError (ConvertTo-IncidentReview $review) | Should -BeNullOrEmpty
            $review | Add-Member timeline @([pscustomobject]@{ time = '09:10'; event = 'Alert'; source = 2 })
            Get-ReviewError (ConvertTo-IncidentReview $review) | Should -BeNullOrEmpty
            $review.prevention = @('01')
            $review.timeline[0].source = '01'
            (Get-ReviewError (ConvertTo-IncidentReview $review)).field | Should -Be 'timeline', 'prevention'
        }
        It 'refuses an incident review with <Field> as <Value>' -ForEach @(
            @{ Field = 'service'; Value = 'Payroll' }
            @{ Field = 'service'; Value = @() }
            @{ Field = 'severity'; Value = 9 }
            @{ Field = 'severity'; Value = 4.5 }
            @{ Field = 'severity'; Value = @() }
            @{ Field = 'customers'; Value = @() }
            @{ Field = 'action'; Value = $null }
            @{ Field = 'timeline'; Value = @() }
            @{ Field = 'timeline'; Value = @(@{ time = 'noon'; event = 'Alert' }) }
            @{ Field = 'timeline'; Value = @(@{ time = '09:10'; event = 'Alert'; source = 'Nobody' }) }
            @{ Field = 'prevention'; Value = @('More coffee') }
            @{ Field = 'prevention'; Value = @('A tested rollback', '') }
            @{ Field = 'prevention'; Value = 'A tested rollback' }
            @{ Field = 'service'; Value = 'mail' }
            @{ Field = 'timeline'; Value = @{ time = '09:10'; event = 'Alert' } }
            @{ Field = 'prevention'; Value = @('A tested rollback', 'A tested rollback') }
            @{ Field = 'customers'; Value = @('a', 'b') }
            @{ Field = 'action'; Value = @('x', 'y') }
            @{ Field = 'timeline'; Value = @(@{ time = '09:10'; event = 'Alert' }, $null) }
            @{ Field = 'timeline'; Value = @(@{ time = '09:10'; event = @('Alert', 'more') }) }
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
