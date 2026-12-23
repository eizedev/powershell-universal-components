#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Survey outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs. The browser side: tests/js/survey*.test.js.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    function script:Definition($Survey) { $Survey.definition | ConvertFrom-Json -AsHashtable }
    function script:Element([scriptblock]$Content) { (ConvertTo-UDSurveyDefinition -Content $Content -WarningAction SilentlyContinue | ConvertFrom-Json -AsHashtable).pages[0].elements[0] }
}

Describe 'New-UDSurvey' {
    It 'returns the plugin hashtable for ud-survey with the definition as text' {
        $s = New-UDSurvey -Id 'order' -FinishText 'Send' -Content { New-UDSurveyField -Name Host -Label 'Host' -Required }
        $s.type | Should -Be 'ud-survey'
        $s.isPlugin | Should -BeTrue
        $s.assetId | Should -Be 'asset-under-test'
        $s.id | Should -Be 'order'
        $s.finishText | Should -Be 'Send'
        $s.lists | Should -Be '[]'
        $element = (Definition $s).pages[0].elements[0]
        $element.name | Should -BeExactly 'Host'
        $element.isRequired | Should -BeTrue
    }
    It 'registers the event scripts and one script per list, with what each list depends on' {
        $s = New-UDSurvey -Id v -OnFinish { 1 } -OnValidateStep { 2 } -Content {
            New-UDSurveyStep -Label 'vCenter' -Content { New-UDSurveyField -Name vcenter -Type Select -Options a, b }
            New-UDSurveyStep -Label 'Cluster' -Content {
                New-UDSurveyField -Name cluster -Type Select -LoadOptions { Get-Cluster $EventData.Context.VCENTER }
                New-UDSurveyGroup -Name disks -Repeat -Content {
                    New-UDSurveyField -Name kind
                    New-UDSurveyField -Name store -Type Select -LoadOptions { Get-Store $EventData.Item.kind $EventData.Context['cluster'] }
                }
            }
        }
        $s.onFinish.RegisteredId | Should -Be 'v-onFinish'
        $s.onValidateStep.RegisteredId | Should -Be 'v-onValidateStep'
        $s.ContainsKey('onStepChange') | Should -BeFalse
        $lists = @($s.lists | ConvertFrom-Json)
        $cluster = $lists | Where-Object field -EQ 'cluster'
        $cluster.dependsOn | Should -Be 'vcenter'
        $s[$cluster.prop].RegisteredId | Should -Be "v-$($cluster.prop)"
        $store = $lists | Where-Object field -EQ 'store'
        $store.group | Should -Be 'disks'
        $store.dependsOn | Should -Be 'cluster'
        $store.itemDependsOn | Should -Be 'kind'
    }
    It 'answers a list script with JSON text: rows, plain values, dates and nothing' {
        $s = New-UDSurvey -Id v -Content {
            New-UDSurveyField -Name a -Type Select -ValueProperty Id -LabelProperty Name -LoadOptions { [pscustomobject]@{ Id = 1; Name = 'One' }; [pscustomobject]@{ Id = 2; Name = 'Two' } }
            New-UDSurveyField -Name b -Type Select -LoadOptions { }
            New-UDSurveyField -Name c -Type Select -LoadOptions { 'x' }
            New-UDSurveyField -Name d -Type Select -LoadOptions { Write-Error 'gone' }
        }
        $answer = @{}
        foreach ($list in $s.lists | ConvertFrom-Json) { $answer[$list.field] = $s[$list.prop].ScriptBlock }
        & $answer.a | Should -Be '[{"value":1,"text":"One"},{"value":2,"text":"Two"}]'
        & $answer.b | Should -Be '[]'
        & $answer.c | Should -Be '["x"]'
        { & $answer.d } | Should -Throw 'gone'
    }
    It 'takes a definition as JSON with its lists and answers' {
        $json = '{"pages":[{"name":"p","elements":[{"type":"text","name":"a"},{"type":"dropdown","name":"b"}]}]}'
        $s = New-UDSurvey -Definition $json -Context @{ a = 'x' } -ActiveStep p -LoadOptions @{ b = @{ Script = { Get-It }; DependsOn = 'a' } }
        ($s.lists | ConvertFrom-Json).dependsOn | Should -Be 'a'
        $s.context | Should -Be '{"a":"x"}'
        { New-UDSurvey -Definition $json -LoadOptions @{ zz = { 1 } } } | Should -Throw -ErrorId 'UDSurvey.LoadOptions*'
        { New-UDSurvey -Definition $json -ActiveStep nope } | Should -Throw -ErrorId 'UDSurvey.ActiveStep*'
    }
    It 'takes a definition as lines of a file, a hashtable and an object alike' {
        $file = Join-Path $TestDrive 'form.json'
        Set-Content -LiteralPath $file -Value '{', '  "title": "T",', '', '  "pages": [{ "name": "p", "elements": [{ "type": "text", "name": "Host", "isRequired": true }] }]', '}'
        Set-Content -LiteralPath "$file.title" -Value 'T'
        $table = @{ title = Get-Content -LiteralPath "$file.title"; pages = @(@{ name = 'p'; elements = @(@{ type = 'text'; name = 'Host'; isRequired = $true }) }) }
        $forms = (Get-Content -LiteralPath $file), $table, (Get-Content -LiteralPath $file -Raw | ConvertFrom-Json)
        foreach ($form in $forms) {
            $definition = Definition (New-UDSurvey -Definition $form)
            $definition.title | Should -BeExactly 'T'
            $definition.pages.Count | Should -Be 1
            $definition.pages[0].elements[0].name | Should -BeExactly 'Host'
            $definition.pages[0].elements[0].isRequired | Should -BeTrue
        }
        $loop = @{}
        $loop.pages = @($loop)
        foreach ($wrong in (Get-Item -LiteralPath $file), 5, ' ', @(1, 2), $loop) { { New-UDSurvey -Definition $wrong } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*' }
    }
    It 'names every mistake of a definition with its place' {
        $json = '{"pages":[{"name":"p","elements":[{"type":"txt","name":"x"},{"type":"text","Name":"y","visibleIf":"{a} = "},{"type":"file","name":"f"}]}],"triggers":[{"type":"complete","expression":"foo()"}]}'
        $problem = { New-UDSurvey -Definition $json } | Should -Throw -ErrorId 'UDSurvey.Definition*' -PassThru
        foreach ($place in 'pages[0].elements[0]: ', 'pages[0].elements[1].Name: ', 'pages[0].elements[1].visibleIf: ', 'pages[0].elements[2]: ', 'triggers[0].expression: ') { $problem.Exception.Message.Contains($place) | Should -BeTrue -Because $place }
        { New-UDSurvey -Definition '{x' } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
    }
    It 'refuses <Case>' -ForEach @(
        @{ Case = 'names that differ only in case'; Id = 'DuplicateName'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name A } }
        @{ Case = 'a condition on an unknown field'; Id = 'Condition'; Content = { New-UDSurveyField -Name a -VisibleIf { $Context.b } } }
        @{ Case = '-contains on a single value'; Id = 'Condition'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name b -VisibleIf { $Context.a -contains 1 } } }
        @{ Case = 'lists that wait for each other'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a -Type Select -LoadOptions { $EventData.Context.b }; New-UDSurveyField -Name b -Type Select -LoadOptions { $EventData.Context.a } } }
        @{ Case = 'a list script whose fields nobody can tell'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a -Type Select -LoadOptions { Get-It $EventData.Context } } }
        @{ Case = 'another component inside the form'; Id = 'Content'; Content = { @{ type = 'mu-typography' } } }
        @{ Case = 'a parameter the type does not have'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Options 1 } }
        @{ Case = '-Options with -LoadOptions'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Type Select -Options 1 -LoadOptions { 1 } } }
    ) {
        { New-UDSurvey -Content $Content } | Should -Throw -ErrorId "UDSurvey.$Id*"
    }
}

Describe 'Conditions' {
    It 'translates <Condition>' -ForEach @(
        @{ Condition = { $Context.a -eq 'x' }; Expression = "{a} = 'x'" }
        @{ Condition = { $Context.sw }; Expression = '{sw}' }
        @{ Condition = '{a} > 5'; Expression = '{a} > 5' }
    ) {
        InModuleScope PowerShellUniversal.Component.Survey -Parameters $_ { param($Condition, $Expression) ConvertTo-UDSurveyCondition $Condition | Should -Be $Expression }
    }
    It 'refuses <Condition>, which the browser cannot evaluate' -ForEach @(
        @{ Condition = { $Context.a -eq $outer } }
        @{ Condition = { Get-Date } }
        @{ Condition = { $Context.a -ceq 'x' } }
        @{ Condition = { $Context.a.ToUpper() -eq 'X' } }
        @{ Condition = { $Context.a; $Context.b } }
    ) {
        InModuleScope PowerShellUniversal.Component.Survey -Parameters $_ {
            param($Condition)
            $problem = try { ConvertTo-UDSurveyCondition $Condition } catch { $_.FullyQualifiedErrorId }
            $problem | Should -BeLike 'UDSurvey.Condition*'
        }
    }
    It 'finds the mistake in <Expression>' -ForEach @(
        @{ Expression = '{a} =' }, @{ Expression = '({a}' }, @{ Expression = '{a} {b}' }, @{ Expression = "{a} = 'x" }, @{ Expression = 'nope({a})' }
    ) {
        InModuleScope PowerShellUniversal.Component.Survey -Parameters $_ { param($Expression) Get-UDSurveyExpressionProblem $Expression | Should -Not -BeNullOrEmpty }
    }
    It 'accepts <Expression>' -ForEach @(
        @{ Expression = "{a} = 'it\'s' and ({b} > -5 or !{c})" }, @{ Expression = 'iif({a} empty, 1, 2) = 1' }, @{ Expression = "{a} anyof ['x', 'y']" }, @{ Expression = '{panel.x} notempty' }
    ) {
        InModuleScope PowerShellUniversal.Component.Survey -Parameters $_ { param($Expression) Get-UDSurveyExpressionProblem $Expression | Should -BeNullOrEmpty }
    }
}

Describe 'New-UDSurveyField and New-UDSurveyGroup' {
    It 'writes dates and numbers as the browser reads them, in any culture' {
        $before = [cultureinfo]::CurrentCulture
        try {
            [cultureinfo]::CurrentCulture = 'de-DE'
            $date = Element { New-UDSurveyField -Name d -Type Date -Minimum '2026-01-01' -Value ([datetime]'2026-02-03') }
            $number = Element { New-UDSurveyField -Name n -Type Number -Minimum '1.5' }
        } finally { [cultureinfo]::CurrentCulture = $before }
        $date.min | Should -Be '2026-01-01'
        $date.defaultValue | Should -Be '2026-02-03'
        $number.min | Should -Be 1.5
    }
    It 'builds fields from rows of a table, empty cells left out' {
        $rows = "Name,Type,Label,Options,Minimum,VisibleIf`nhost,Text,Host,,,`ncpu,Number,,,3,{host} notempty" | ConvertFrom-Csv
        $host1, $cpu = (New-UDSurvey -Content { $rows | New-UDSurveyField } | ForEach-Object { Definition $_ }).pages[0].elements
        $host1.Keys | Sort-Object | Should -Be 'name', 'title', 'type'
        $cpu.visibleIf | Should -Be '{host} notempty'
    }
    It 'clears a field with -ClearOn, in a repeating group with the field of the same entry' {
        (Definition (New-UDSurvey -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -ClearOn a })).pages[0].elements[1].resetValueIf | Should -Be '{a} notempty or {a} empty'
        $group = Element { New-UDSurveyGroup -Name g -Repeat -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -ClearOn a } }
        $group.templateElements[1].resetValueIf | Should -Be '{panel.a} notempty or {panel.a} empty'
    }
    It 'gives -Minimum of a group only with -Repeat, and takes only names a script can read' {
        { New-UDSurveyGroup -Name g -Minimum 1 -Content { New-UDSurveyField -Name a } } | Should -Throw -ErrorId 'UDSurvey.GroupParameter*'
        foreach ($name in '1a', 'a b', 'a.b', 'locale') { { New-UDSurveyField -Name $name } | Should -Throw -Because $name }
    }
}

Describe 'ConvertTo-UDSurveyDefinition' {
    It 'gives the JSON New-UDSurvey takes, and names the lists it cannot hold' {
        $content = { New-UDSurveyStep -Name s -Label 'Step' -Content { New-UDSurveyField -Name a -Type Select -LoadOptions { 1 } } }
        $json = ConvertTo-UDSurveyDefinition -Content $content -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -BeLike '*-LoadOptions @{ a = { ... } }*'
        (New-UDSurvey -Definition $json).definition | ConvertFrom-Json | ConvertTo-Json -Depth 20 | Should -Be ((New-UDSurvey -Content $content).definition | ConvertFrom-Json | ConvertTo-Json -Depth 20)
    }
}

Describe 'Set-UDSurvey' {
    BeforeAll {
        & $script:module { function script:Set-UDElement { param($Id, $Properties) $script:Sent = @{ Id = $Id; Command = $Properties.command | ConvertFrom-Json } } }
    }
    AfterAll { & $script:module { Remove-Item -Path function:Set-UDElement, variable:Sent -ErrorAction Ignore } }
    It 'sends one command, a new one with each call' {
        Set-UDSurvey -Id order -Context @{ Host = $null; Cpu = 2 } -ActiveStep two -FieldError (New-UDSurveyError -Field Host -Message 'No')
        $first = & $script:module { $Script:Sent }
        $first.Id | Should -Be 'order'
        $context = $first.Command.context | ConvertFrom-Json
        $context.Cpu | Should -Be 2
        $context.PSObject.Properties.Name | Should -Contain 'Host'
        $first.Command.activeStep | Should -Be 'two'
        $first.Command.fieldError[0].field | Should -Be 'Host'
        Set-UDSurvey -Id order -ReloadOptions
        (& $script:module { $Script:Sent }).Command.id | Should -Not -Be $first.Command.id
    }
    It 'refuses a call that changes nothing, and errors made by hand' {
        { Set-UDSurvey -Id order } | Should -Throw -ErrorId 'UDSurvey.Nothing*'
        { Set-UDSurvey -Id order -FieldError @{ Host = 'No' } } | Should -Throw -ErrorId 'UDSurvey.FieldError*'
    }
}
