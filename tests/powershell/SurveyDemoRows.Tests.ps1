#Requires -Version 7.4
# Pester tests for the page "Onboarding" of PowerShellUniversal.Component.Survey.Demo with other rows than its own:
# a new row is a new field, in the form and in the check, and a row the check cannot read stops the page.

Describe 'Survey demo module: the rows of the onboarding form' {
    BeforeAll {
        . (Join-Path $PSScriptRoot 'SurveyDemoPages.ps1')
        $script:savedFile = $onboardingFile
        # the page and its -OnFinish then read these rows after those of the showcase: sets the caller's $onboardingFile
        function script:Use-Row {
            param([string[]]$Row)
            $file = Join-Path $TestDrive 'rows.csv'
            @(Get-Content -LiteralPath $script:savedFile) + $Row | Set-Content -LiteralPath $file
            Set-Variable -Name onboardingFile -Value $file -Scope 1
        }
        function script:Get-Definition {
            (. ($script:app.Pages | Where-Object Name -EQ 'Onboarding').Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-survey' }).definition | ConvertFrom-Json
        }
    }
    AfterAll { Remove-SurveyDemoStub }
    BeforeEach {
        $script:person = Get-PersonAnswer
    }

    It 'asks, requires and keeps a new row with a condition, without another line of code' {
        # Step,Name,Label,Type,Options,Required,When,Pattern,PatternMessage,HelperText,SameLine
        Use-Row 'Person,manager,Manager,Text,,true,Contract=External,,,,'
        ((Get-Definition).pages.elements | Where-Object name -EQ 'manager').visibleIf | Should -Be "substring({contract}, 0) anyof ['External']"
        foreach ($pair in @{ contract = 'External'; company = 'Example Ltd'; until = '2027-12-31' }.GetEnumerator()) { $script:person[$pair.Key] = $pair.Value }
        Send-Answer Onboarding onFinish $script:person | Should -Be 'manager: Manager is missing.'
        $script:person.manager = 'Sam'
        ((Send-Answer Onboarding onFinish $script:person)[-1] | ConvertFrom-Json).manager | Should -Be 'Sam'
    }
    It 'hides a row whose own condition depends on a hidden one, in the form and in the check' {
        Use-Row 'Access,sponsor,Sponsor,Radio,IT|HR,true,admin=true,,,,', 'Access,ticket,Ticket,Text,,true,sponsor=IT,,,,'
        ((Get-Definition).pages.elements | Where-Object name -EQ 'ticket').visibleIf | Should -Be "{admin} anyof [true] and substring({sponsor}, 0) anyof ['IT']"
        $script:person.sponsor = 'IT'
        (Send-Answer Onboarding onFinish $script:person)[0] | Should -BeLike 'success:*'
        $script:person.admin = $true
        $script:person.reason = 'Patching'
        Send-Answer Onboarding onFinish $script:person | Should -Be 'ticket: Ticket is missing.'
    }
    It 'checks a pattern without a message, and its case' {
        Use-Row 'Access,cost,Cost centre,Text,,true,,^CC[0-9]{4}$,,,'
        foreach ($wrong in 'anything at all', 'cc1234') {
            $script:person.cost = $wrong
            Send-Answer Onboarding onFinish $script:person | Should -Be 'cost: Cost centre has the wrong form.'
        }
        $script:person.cost = 'CC1234'
        (Send-Answer Onboarding onFinish $script:person)[0] | Should -BeLike 'success:*'
    }
    It 'reads a pattern as the browser does: \d is 0 to 9' {
        Use-Row 'Access,cost,Cost centre,Text,,true,,^CC\d{4}$,,,'
        $script:person.cost = 'CC' + -join (0x0661..0x0664 | ForEach-Object { [char]$_ })
        Send-Answer Onboarding onFinish $script:person | Should -Be 'cost: Cost centre has the wrong form.'
        $script:person.cost = 'CC1234'
        (Send-Answer Onboarding onFinish $script:person)[0] | Should -BeLike 'success:*'
    }
    It 'asks for the field of a condition on numbers, with spaces in the cell: <When>' -ForEach @(@{ When = 'seats= 1' }, @{ When = ' seats = 1 | 2 ' }, @{ When = 'seats=2|1' }) {
        Use-Row 'Access,seats,Seats,Radio,0|1|2,true,,,,,', "Access,why,Why,Text,,true,$When,,,,"
        # the texts of the options, as the server compares them
        ((Get-Definition).pages.elements | Where-Object name -EQ 'why').visibleIf | Should -Match "^substring\(\{seats\}, 0\) anyof \['[12]'(, '[12]')?\]$"
        $script:person.seats = 1
        Send-Answer Onboarding onFinish $script:person | Should -Be 'why: Why is missing.'
        $script:person.why = 'because'
        ((Send-Answer Onboarding onFinish $script:person)[-1] | ConvertFrom-Json).why | Should -Be 'because'
        $script:person.seats = 0
        (Send-Answer Onboarding onFinish $script:person)[-1] | Should -Not -Match 'because'
    }
    It 'tells options apart that are the same number' {
        # that the browser does so too: tests/js/survey-demo-rows.test.js
        Use-Row 'Access,release,Release,Radio,3.1|3.10,true,,,,,', 'Access,why,Why,Text,,true,release=3.1,,,,'
        $script:person.release = '3.10'
        (Send-Answer Onboarding onFinish $script:person)[0] | Should -BeLike 'success:*'
        $script:person.release = '3.1'
        Send-Answer Onboarding onFinish $script:person | Should -Be 'why: Why is missing.'
    }
    It 'refuses <Value> for a list of numbers' -ForEach @(@{ Value = '01' }, @{ Value = '1.0' }, @{ Value = @(1, '01') }, @{ Value = @(1, 1) }, @{ Value = @(1, '') }, @{ Value = @(1, $null) }, @{ Value = @(, @(1, 2)) }) {
        Use-Row 'Access,days,Days,MultiSelect,1|2|3,,,,,,'
        $script:person.days = $Value
        Send-Answer Onboarding onFinish $script:person | Should -BeLike 'days: *'
        $script:person.days = @(1, 3)
        ((Send-Answer Onboarding onFinish $script:person)[-1] | ConvertFrom-Json).days | Should -Be 1, 3
    }
    It 'wants a required switch on' {
        Use-Row 'Access,rules,I know the rules,Switch,,true,,,,,'
        $script:person.rules = $false
        Send-Answer Onboarding onFinish $script:person | Should -Be 'rules: Switch on: I know the rules.'
    }
    It 'asks a field for a switch that is off, in the form and in the check' {
        # that the browser counts an untouched switch as off: tests/js/survey-demo-rows.test.js
        Use-Row 'Access,why,Why none,Text,,true,admin=false,,,,'
        $elements = (Get-Definition).pages.elements
        ($elements | Where-Object name -EQ 'why').visibleIf | Should -Be '{admin} anyof [false]'
        ($elements | Where-Object name -EQ 'admin').defaultValue | Should -BeExactly $false
        $script:person.admin = $false
        Send-Answer Onboarding onFinish $script:person | Should -Be 'why: Why none is missing.'
        $script:person.admin = $true
        $script:person.reason = 'Patching'
        (Send-Answer Onboarding onFinish $script:person)[0] | Should -BeLike 'success:*'
    }
    It 'takes a row with any name, spaces around its cells and options, and no label' {
        Use-Row 'Access,values, ,Text,,true,,,,,', ' access , code ,Code, Radio , 007 | 008 | 008 , TRUE ,,,,,'
        $definition = Get-Definition
        $definition.pages.title | Should -Be 'Person', 'Workplace', 'Access'
        ($definition.pages.elements | Where-Object name -EQ 'code').choices | Should -Be '007', '008'
        Send-Answer Onboarding onFinish $script:person | Should -Be 'values: values is missing.', 'code: Code is missing.'
        $script:person.values = 'any'
        $script:person.code = '008'
        $received = (Send-Answer Onboarding onFinish $script:person)[-1] | ConvertFrom-Json
        $received.code | Should -Be '008'
        $received.name | Should -Be 'Robin Example'
    }
    It 'stops the page at a row it cannot check: <Row>' -ForEach @(
        @{ Row = ',x,X,Text,,,,,,,'; Because = '*Step and a Name*' }
        @{ Row = 'Access,,X,Text,,,,,,,'; Because = '*Step and a Name*' }
        @{ Row = 'Access,Admin,X,Text,,,,,,,'; Because = '*Step and a Name of its own*' }
        @{ Row = 'Access,x,X,,,,,,,,'; Because = 'x: the type*' }
        @{ Row = 'Access,x,X,Text,,,,,,,often'; Because = 'x: SameLine is true, false or empty*' }
        @{ Row = 'Access,x,X,Text,,true,contract,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,contract=,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,contract=External|,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,contract=External=x,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,admin,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,x=1,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,true,applications=CRM,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Workplace,x,X,Text,,true,monitors=01,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Workplace,x,X,Text,,true,monitors=1.0,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Workplace,x,X,Text,,true,monitors=1|02,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Workplace,x,X,Text,,true,monitors=1 2,,,,'; Because = 'x: the condition*' }
        # refused by New-UDSurveyField
        @{ Row = 'Access,x y,X,Text,,true,,,,,'; Because = '*x y*' }
        @{ Row = 'Access,x,X,Select,,true,,,,,'; Because = 'x: -Type Select needs -Options*' }
        @{ Row = 'Access,x,X,Select,|,true,,,,,'; Because = 'x: -Type Select needs -Options*' }
        @{ Row = 'Access,x,X,Text,A|B,true,,,,,'; Because = 'x: -Options does not apply*' }
        @{ Row = 'Access,x,X,Date,,true,,^2,,,'; Because = 'x: -Pattern does not apply*' }
        @{ Row = 'Access,x,X,Text,,true,,[a,,,'; Because = 'x: the pattern*' }
        @{ Row = 'Access,x,X,Text,,true,,,No.,,'; Because = 'x: -PatternMessage belongs to -Pattern*' }
        @{ Row = 'Access,x,X,Email,,,,,,,'; Because = 'x: the type Email*' }
        @{ Row = 'Access,x,X,Text,,yes,,,,,'; Because = 'x: Required is true, false or empty*' }
        @{ Row = "Access,x,X,Text,,,{contract} = 'External',,,,"; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,,contract=Intern,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,,nobody=1,,,,'; Because = 'x: the condition*' }
        @{ Row = 'Access,x,X,Text,,,name=Robin,,,,'; Because = 'x: the condition*' }
    ) {
        Use-Row $Row
        # as in PSU, which does not stop at an error by itself
        $ErrorActionPreference = 'Continue'
        { Get-Definition } | Should -Throw $Because
    }
    It 'stops at a column it does not know' {
        . $onboardingData
        { ConvertTo-FormField ([pscustomobject]@{ Step = 'A'; Name = 'x'; Type = 'Text'; Maximum = 3 }) } | Should -Throw '*Maximum*'
    }
    It 'treats NULL in the rows of a database as an empty cell, in the form and in the check' {
        . $onboardingData
        $table = [System.Data.DataTable]::new()
        foreach ($column in 'Step', 'Name', 'Label', 'Type', 'Options', 'When', 'Pattern', 'PatternMessage', 'HelperText') { [void]$table.Columns.Add($column, [string]) }
        foreach ($column in 'Required', 'SameLine') { [void]$table.Columns.Add($column, [bool]) }
        $row = $table.NewRow()
        foreach ($cell in @{ Step = 'Person'; Name = 'name'; Label = 'Full name'; Type = 'Text'; Required = $true }.GetEnumerator()) { $row[$cell.Key] = $cell.Value }
        $table.Rows.Add($row)
        $second = $table.NewRow()
        foreach ($cell in @{ Step = 'Person'; Name = 'phone'; Label = 'Phone'; Type = 'Text' }.GetEnumerator()) { $second[$cell.Key] = $cell.Value }
        $table.Rows.Add($second)
        $fields = @(ConvertTo-FormField $table.Rows)
        { New-UDSurvey -Content { $fields | Select-Object -ExcludeProperty Step, When | New-UDSurveyField } } | Should -Not -Throw
        $fields.Name | Should -Be 'name', 'phone'
        (Test-FormAnswer -Field $fields -Answers ([pscustomobject]@{ name = 'Robin' })).Problem | Should -Be $null, $null
        (Test-FormAnswer -Field $fields -Answers ([pscustomobject]@{}))[0].Problem | Should -Be 'Full name is missing.'
    }
}
