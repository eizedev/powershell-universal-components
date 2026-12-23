#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Survey outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs. What a definition may hold: SurveyDefinition.Tests.ps1. The browser
# side: tests/js/survey*.test.js.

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
            New-UDSurveyField -Name e -Type Select -LoadOptions { 'x', 'constructor' }
            New-UDSurveyField -Name f -Type Select -ValueProperty Id -LabelProperty Name -LoadOptions { [pscustomobject]@{ Id = 'prototype|a'; Name = 'P' }; [pscustomobject]@{ Id = 2; Name = 'prototype' } }
        }
        $answer = @{}
        foreach ($list in $s.lists | ConvertFrom-Json) { $answer[$list.field] = $s[$list.prop].ScriptBlock }
        & $answer.a | Should -Be '[{"value":1,"text":"One"},{"value":2,"text":"Two"}]'
        & $answer.b | Should -Be '[]'
        & $answer.c | Should -Be '["x"]'
        { & $answer.d } | Should -Throw 'gone'
        & $answer.e | Should -Be '["x"]' -Because 'one row does not take the list with it, also without a log'
        function Write-PSULog { param($Message, $Level, $Feature) $logged.Add("$Level $Feature $Message") }
        $logged = [Collections.Generic.List[string]]::new()
        & $answer.d | Should -Be '{"type":"error","errorRecords":[]}' -Because 'the reader gets no text of the server'
        $logged | Should -Be 'Error App New-UDSurvey v, list of d: gone'
        $logged.Clear()
        & $answer.f | Should -Be '[{"value":2,"text":"prototype"}]'
        $logged | Should -Be 'Warning App New-UDSurvey v, list of f: leaves out 1 options with the value __proto__, constructor or prototype'
        $logged.Clear()
        $null = & $answer.a
        $logged | Should -BeNullOrEmpty
    }
    It 'gives a list script $EventData as one object, also where PSU hands it over in a collection' {
        $s = New-UDSurvey -Id v -Content {
            New-UDSurveyGroup -Name disks -Repeat -Content {
                New-UDSurveyField -Name size -Type Number
                New-UDSurveyField -Name store -Type Select -LoadOptions { "size $($EventData.Item.size)" }
            }
        }
        $data = '{"Context":{},"Item":{"size":2000}}' | ConvertFrom-Json
        foreach ($EventData in $data, [System.Collections.ObjectModel.Collection[psobject]]@($data)) { & $s.loadOptions0.ScriptBlock | Should -Be '["size 2000"]' }
    }
    It 'takes a definition as JSON with its lists and answers' {
        $json = '{"pages":[{"name":"p","elements":[{"type":"text","name":"a"},{"type":"dropdown","name":"b"}]}]}'
        $s = New-UDSurvey -Definition $json -Context @{ a = 'x' } -ActiveStep p -LoadOptions @{ b = @{ Script = { Get-It }; DependsOn = 'a' } }
        ($s.lists | ConvertFrom-Json).dependsOn | Should -Be 'a'
        $s.context | Should -Be '{"a":"x"}'
        { New-UDSurvey -Definition $json -LoadOptions @{ zz = { 1 } } } | Should -Throw -ErrorId 'UDSurvey.LoadOptions*'
        { New-UDSurvey -Definition $json -ActiveStep nope } | Should -Throw -ErrorId 'UDSurvey.ActiveStep*'
        { New-UDSurvey -Definition '{"elements":[{"type":"text","name":"a"}]}' -ActiveStep nope } | Should -Throw '*no step of this form has a name*' -ErrorId 'UDSurvey.ActiveStep*'
    }
    It 'takes as -AllowedUrl only the beginning of a web address, and repeats no password or key' {
        $field = { New-UDSurveyField -Name a }
        (New-UDSurvey -Content $field -AllowedUrl 'https://cmdb.example.com/api/').allowedUrl | Should -Be 'https://cmdb.example.com/api/'
        foreach ($wrong in 'cmdb.example.com', 'ftp://cmdb.example.com', 'https://cmdb.example.com/?a=1', 'https://cmdb.example.com/#a') { { New-UDSurvey -Content $field -AllowedUrl $wrong } | Should -Throw -Because $wrong }
        foreach ($wrong in 'https://me:hidden@cmdb.example.com/', 'https://me:hid/hidden@cmdb.example.com/', 'https://me:hid//hidden@cmdb.example.com/', 'me:hidden@cmdb.example.com', 'hid:hun//ter@cmdb.example.com',
            'https://cmdb.example.com/x?apikey=hidden', 'https://cmdb.example.com/#access_token=hidden', 'https://cmdb.example.com/?user=a@b&apikey=hidden', 'https://me:hid?den@cmdb.example.com/', 'https://me:hid#den@cmdb.example.com/', "https://cmdb.example.com/?a=1`nhidden", 'cmdb.example.com?hidden') {
            $problem = { New-UDSurvey -Content $field -AllowedUrl $wrong } | Should -Throw -PassThru
            $problem.Exception.Message | Should -Not -Match 'hid'
        }
    }
    It 'keeps quotes of names out of the code of a list script' {
        $s = New-UDSurvey -Id "it's" -Content { New-UDSurveyField -Name a -Type Select -ValueProperty "x'y" -LabelProperty "l$([char]0x2019)m" -LoadOptions { [pscustomobject]@{ "x'y" = 1; "l$([char]0x2019)m" = 'One' } } }
        & $s.loadOptions0.ScriptBlock | Should -Be '[{"value":1,"text":"One"}]'
    }
    It 'takes the labels of labels.js and no other' {
        $file = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Survey' 'Components' 'labels.js'
        $english = [regex]::Match((Get-Content -LiteralPath $file -Raw), '(?s)ENGLISH = Object\.freeze\(\{(.*?)\}\);').Groups[1].Value
        $keys = [regex]::Matches($english, '(?m)^\s+(\w+):').ForEach({ $_.Groups[1].Value }) | Where-Object { $_ -notin 'finish', 'done' }
        $keys.Count | Should -BeGreaterThan 10
        $labels = @{}
        foreach ($key in $keys) { $labels[$key] = 'x' }
        (New-UDSurvey -Labels $labels -Content { New-UDSurveyField -Name a }).labels.Count | Should -Be $keys.Count
        $problem = { New-UDSurvey -Labels @{ nxt = 'x' } -Content { New-UDSurveyField -Name a } } | Should -Throw -ErrorId 'UDSurvey.Labels*' -PassThru
        foreach ($key in $keys) { $problem.Exception.Message | Should -Match "\b$key\b" }
        { New-UDSurvey -Labels @{ finish = 'x' } -Content { New-UDSurveyField -Name a } } | Should -Throw '*-FinishText*'
    }
    It 'refuses <Case>' -ForEach @(
        @{ Case = 'names that differ only in case'; Id = 'DuplicateName'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name A } }
        @{ Case = 'a condition on an unknown field'; Id = 'Condition'; Content = { New-UDSurveyField -Name a -VisibleIf { $Context.b } } }
        @{ Case = '-contains on a single value'; Id = 'Condition'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name b -VisibleIf { $Context.a -contains 1 } } }
        @{ Case = 'lists that wait for each other'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a -Type Select -LoadOptions { $EventData.Context.b }; New-UDSurveyField -Name b -Type Select -LoadOptions { $EventData.Context.a } } }
        @{ Case = 'a list script whose fields nobody can tell'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a -Type Select -LoadOptions { Get-It $EventData.Context } } }
        @{ Case = 'a list script that reads $Context'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name b -Type Select -LoadOptions { Get-It $Context.a } } }
        @{ Case = 'a list script that reads $Context while it sets another variable'; Id = 'Dependency'; Content = { New-UDSurveyField -Name a; New-UDSurveyField -Name b -Type Select -DependsOn a -LoadOptions { $map = @{}; $map[$Context.a] = 1; $map.($Context.a) = 2; $map.Keys } } }
        @{ Case = 'options without a value'; Id = 'Options'; Content = { New-UDSurveyField -Name a -Type Select -Options @([pscustomobject]@{ x = 1 }) } }
        @{ Case = 'another component inside the form'; Id = 'Content'; Content = { @{ type = 'mu-typography' } } }
        @{ Case = 'a parameter the type does not have'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Options 1 } }
        @{ Case = '-Minimum above -Maximum'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Type Number -Minimum 10 -Maximum 9 } }
        @{ Case = 'an earliest date after the latest'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Type Date -Minimum '2026-10-01' -Maximum '2026-09-30' } }
        @{ Case = '-PatternMessage without -Pattern'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -PatternMessage 'No' } }
        @{ Case = '-Options with -LoadOptions'; Id = 'FieldParameter'; Content = { New-UDSurveyField -Name a -Type Select -Options 1 -LoadOptions { 1 } } }
    ) {
        { New-UDSurvey -Content $Content } | Should -Throw -ErrorId "UDSurvey.$Id*"
    }
}

Describe 'Conditions' {
    It 'translates <Condition>' -ForEach @(
        @{ Condition = { $Context.a -eq 'x' }; Expression = "{#a} = 'x'" }
        @{ Condition = { '3.1' -ne $Item.a }; Expression = "'3.1' <> {#panel.a}" }
        @{ Condition = { ($Context.a) -gt '9' }; Expression = "({#a}) > '9'" }
        @{ Condition = { $Context.a -in '3.1', '3.2' }; Expression = "{#a} anyof ['3.1', '3.2']" }
        @{ Condition = { @('3.1') -contains $Context.a }; Expression = "{#a} anyof ['3.1']" }
        @{ Condition = { $Context.a -in 1, 2 }; Expression = '{a} anyof [1, 2]' }
        @{ Condition = { $Context.a -gt 9 }; Expression = '{a} > 9' }
        @{ Condition = { $Context.a -contains '3.1' }; Expression = "{a} contains '3.1'" }
        @{ Condition = { $Context.sw }; Expression = '{sw}' }
        @{ Condition = { $Context.sw -eq $false }; Expression = '{sw} = false' }
        @{ Condition = { $Context.sw -ne $false }; Expression = '{sw} <> false' }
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
        @{ Condition = { $Context.a -eq 'C:\' } }
    ) {
        InModuleScope PowerShellUniversal.Component.Survey -Parameters $_ {
            param($Condition)
            $problem = try { ConvertTo-UDSurveyCondition $Condition } catch { $_.FullyQualifiedErrorId }
            $problem | Should -BeLike 'UDSurvey.Condition*'
        }
    }
    It 'refuses to compare several values with one by <Condition>' -ForEach @(
        @{ Condition = { $Context.m -eq 'x' } }, @{ Condition = { $Context.c -ne 'x' } }, @{ Condition = { 'x' -eq $Context.m } }, @{ Condition = { $Context.m -gt 1 } }
        @{ Condition = { ($Context.m) -ge 1 } }, @{ Condition = { $Context.m -lt 1 } }, @{ Condition = { $Context.m -le 1 } }, @{ Condition = { $Context.a -eq $Context.m } }
        @{ Condition = { $Context.a -eq '' -and $Context.m -eq 'x' } }
    ) {
        $content = { New-UDSurveyField -Name a; New-UDSurveyField -Name m -Type MultiSelect -Options 'x', 'y'; New-UDSurveyField -Name c -Type Checkbox -Options 'x', 'y'; New-UDSurveyField -Name b -VisibleIf $Condition }
        { New-UDSurvey -Content $content } | Should -Throw -ErrorId 'UDSurvey.Condition*' -ExpectedMessage '*several values*-contains*'
    }
    It 'refuses it for a field of the same entry' {
        $content = { New-UDSurveyGroup -Name g -Repeat -Content { New-UDSurveyField -Name m -Type MultiSelect -Options 'x', 'y'; New-UDSurveyField -Name b -VisibleIf { $Item.m -eq 'x' } } }
        { New-UDSurvey -Content $content } | Should -Throw -ErrorId 'UDSurvey.Condition*' -ExpectedMessage '*several values*'
    }
    It 'takes <Condition> for a field with several values' -ForEach @(
        @{ Condition = { $Context.m -contains 'x' } }, @{ Condition = { $Context.m -eq $null } }, @{ Condition = { $Context.m -ne '' } }, @{ Condition = { $Context.m } }
        @{ Condition = { $Context.m -contains 'x' -and $Context.a -eq 'x' } }, @{ Condition = { $Context.a -eq 'x' -or $Context.m -contains 'y' } }
        @{ Condition = "{m} = ['x']" }, @{ Condition = "{m} = {c}" }, @{ Condition = "{m[0]} = 'x'" }, @{ Condition = '{m.length} > 1' }, @{ Condition = "{m} = ''" }
    ) {
        $content = { New-UDSurveyField -Name a; New-UDSurveyField -Name m -Type MultiSelect -Options 'x', 'y'; New-UDSurveyField -Name c -Type Checkbox -Options 'x', 'y'; New-UDSurveyField -Name b -VisibleIf $Condition }
        New-UDSurvey -Content $content | Should -Not -BeNullOrEmpty
    }
    It 'takes {#name} in an expression as the field name' {
        $content = { New-UDSurveyField -Name a; New-UDSurveyField -Name b -VisibleIf "{#a} = '3.1' and {#owner} = '1'" }
        { New-UDSurvey -Content $content } | Should -Throw -ErrorId 'UDSurvey.Condition*' -ExpectedMessage '*names the field owner,*'
        { New-UDSurvey -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -VisibleIf "{#a} = '3.1'" } } | Should -Not -Throw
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
    It 'takes $Context and $Item in a list script that sets them itself: <_>' -ForEach @(
        { foreach ($item in Get-It) { $item.a } }
        { Get-It | ForEach-Object { $item = $_; $item.a } }
        { Get-It -PipelineVariable item | ForEach-Object { $item.a } }
        { $context = $EventData.Context; $context.a }
        { [object]$Context, $rest = Get-It; $Context.a }
        { $first, ($rest, $Context) = Get-It; $Context.a }
        { function Read-It { param($Item) $Item.a }; Read-It (Get-It) }
        { Set-Variable -Name item -Value (Get-It); $item.a }
    ) {
        $script = $_
        { New-UDSurvey -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -Type Select -DependsOn a -LoadOptions $script } } | Should -Not -Throw
    }
    It 'takes $Context in a list script when the app has a variable of that name' {
        $context = @{ a = 1 }
        { New-UDSurvey -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -Type Select -LoadOptions { $context.a } } } | Should -Not -Throw
    }
    It 'takes nothing of a row over into the next one that has no such column' {
        $full = [pscustomobject]@{ Name = 'a'; Type = 'Select'; Label = 'A'; Placeholder = 'p'; LoadOptions = { 1 }; ValueProperty = 'v'; LabelProperty = 'l'; DependsOn = 'x'; HideWhenEmpty = $true; RequiredIf = '{x} notempty'; Required = $true }
        $range = [pscustomobject]@{ Name = 'b'; Type = 'Number'; Minimum = 1; Maximum = 2 }
        $pattern = [pscustomobject]@{ Name = 'c'; Pattern = '^x$'; PatternMessage = 'x' }
        $fields = $full, [pscustomobject]@{ Name = 'd'; Type = 'Switch' }, $range, $pattern, [pscustomobject]@{ Name = 'e'; Type = 'Radio'; Options = 1, 2 }, [pscustomobject]@{ Name = 'f' } | New-UDSurveyField
        $fields.Definition.name | Should -Be 'a', 'd', 'b', 'c', 'e', 'f'
        { [pscustomobject]@{ Name = 'a'; Type = 'Radio'; Options = 1, 2 }, [pscustomobject]@{ Name = 'b'; Type = 'Radio' } | New-UDSurveyField } | Should -Throw -ErrorId 'UDSurvey.FieldParameter*' -Because 'the second row has no options of its own'
    }
    It 'starts a switch off, unless -Value says otherwise' {
        $fields = (Definition (New-UDSurvey -Content { New-UDSurveyField -Name a -Type Switch; New-UDSurveyField -Name b -Type Switch -Value $true; New-UDSurveyField -Name c -Type Switch -Value ''; New-UDSurveyField -Name d })).pages[0].elements
        $fields[0].defaultValue | Should -BeExactly $false
        $fields[1].defaultValue | Should -BeExactly $true
        $fields[2].defaultValue | Should -BeExactly $false
        $fields[3].Keys | Should -Not -Contain 'defaultValue'
    }
    It 'clears a field with -ClearOn, in a repeating group with the field of the same entry' {
        (Definition (New-UDSurvey -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -ClearOn a })).pages[0].elements[1].resetValueIf | Should -Be '{a} notempty or {a} empty'
        $group = Element { New-UDSurveyGroup -Name g -Repeat -Content { New-UDSurveyField -Name a; New-UDSurveyField -Name b -ClearOn a } }
        $group.templateElements[1].resetValueIf | Should -Be '{panel.a} notempty or {panel.a} empty'
    }
    It 'gives -Minimum of a group only with -Repeat, and takes only names a script can read' {
        { New-UDSurveyGroup -Name g -Minimum 1 -Content { New-UDSurveyField -Name a } } | Should -Throw -ErrorId 'UDSurvey.GroupParameter*'
        foreach ($name in "a`n", '1a', 'a b', 'a.b', 'locale') { { New-UDSurveyField -Name $name } | Should -Throw -Because $name }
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
