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
        function Write-PSULog { param($Message, $Level, $Feature) $logged.Add("$Level $Feature $Message") }
        $logged = [Collections.Generic.List[string]]::new()
        & $answer.d | Should -Be '{"type":"error","errorRecords":[]}' -Because 'the reader gets no text of the server'
        $logged | Should -Be 'Error App New-UDSurvey v, list of d: gone'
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
    It 'hands on the definition it checked: comments gone, keys and order as written, ignored keys left out' {
        $s = New-UDSurvey -WarningVariable warnings -WarningAction SilentlyContinue -Definition @'
{ // a comment
  "title": "2026-12-24T00:00:00", "navigateToUrl": "/x", "cookieName": "c", "surveyId": "s", "showBrandInfo": true,
  "elements": [{ "type": "text", "name": "Host", "title": "it's", },],
}
'@
        $s.definition | Should -BeLike '{"title":"2026-12-24T00:00:00","elements":`[{"type":"text","name":"Host","title":"it*s"}`]}'
        "$warnings" | Should -BeLike '*navigateToUrl, cookieName, surveyId, showBrandInfo*'
        { New-UDSurvey -Definition "{'elements':[{'type':'text','name':'a'}]}" } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
        { New-UDSurvey -Definition '{"title":"a","title":"b","elements":[{"type":"text","name":"a"}]}' } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
    }
    It 'sends of the context only what the form uses' {
        $definition = @{
            title             = 'Order of {customer.name}'
            calculatedValues  = @(@{ name = 'total'; expression = '{size} * 2' })
            triggers          = @(@{ type = 'setvalue'; expression = '{isAdmin} = true'; setToName = 'byTrigger'; setValue = 1 })
            elements          = @(
                @{ type = 'text'; name = 'size' }
                @{ type = 'checkbox'; name = 'q'; valueName = 'tags'; choices = 1, 2; showOtherItem = $true }
                @{ type = 'paneldynamic'; name = 'disks'; templateElements = @(@{ type = 'text'; name = 'gb' }) }
                @{ type = 'matrixdropdown'; name = 'grid'; rows = @('r1'); columns = @(@{ name = 'c1' }) }
                @{ type = 'matrixdynamic'; name = 'list'; columns = @(@{ name = 'c2' }) }
                @{ type = 'multipletext'; name = 'many'; items = @(@{ name = 'i1' }) }
                @{ type = 'matrix'; name = 'plain'; rows = @('r1'); columns = @('x') }
            )
        }
        $all = [ordered]@{
            SIZE = 3; secret = 's'; q = 'the name, not the value name'; tags = @(1, @{ secret = 1 }); 'tags-Comment' = 'more'
            disks = @(@{ gb = 1; secret = 1 }, @{ secret = 1 }); grid = @{ r1 = @{ c1 = 1; secret = 1 } }; list = @(@{ c2 = 1; secret = 1 })
            many = @{ i1 = 1; secret = 1 }; plain = @{ r1 = 'x' }; total = 6; byTrigger = 1; isAdmin = $true; customer = @{ name = 'n'; secret = 1 }
        }
        foreach ($context in $all, ($all | ConvertTo-Json -Depth 9), [pscustomobject]$all) {
            $sent = (New-UDSurvey -Definition $definition -Context $context).context
            $sent | Should -Not -Match 'secret'
            $answers = $sent | ConvertFrom-Json -AsHashtable
            ($answers.Keys | Sort-Object) -join ' ' | Should -Be 'byTrigger customer disks grid isAdmin list many plain SIZE tags tags-Comment total'
            $answers.disks.Count | Should -Be 2
            $answers.tags | Should -Be 1
            @($answers.disks[0].gb, $answers.grid.r1.c1, $answers.list[0].c2, $answers.many.i1, $answers.plain.r1, $answers.customer.name) | Should -Be 1, 1, 1, 1, 'x', 'n'
        }
        $field = { New-UDSurveyField -Name owner -Label 'Owner, {greeting}' }
        (New-UDSurvey -Content $field -Context @{ owner = @{ name = 'n'; secret = 1 }; other = 1; greeting = 'Hi' }).context | Should -Be '{"greeting":"Hi"}'
        { New-UDSurvey -Content $field -Context '{"owner":1,}{' } | Should -Throw -ErrorId 'UDSurvey.Context*'
        { New-UDSurvey -Content $field -Context '[1]' } | Should -Throw -ErrorId 'UDSurvey.Context*'
    }
    It 'warns about names in the conditions of a definition that nothing has' {
        $form = { param($condition) @{ elements = @(@{ type = 'text'; name = 'site' }, @{ type = 'text'; name = 'b'; visibleIf = $condition }) } }
        $null = New-UDSurvey -Definition (& $form '{sitte} = ''{x}'' and {site-Comment} empty') -WarningVariable warnings -WarningAction SilentlyContinue
        "$warnings" | Should -BeLike '*sitte (elements`[1`].visibleIf).*'
        "$warnings" | Should -Not -BeLike '*{x}*'
        $null = New-UDSurvey -Definition (& $form '{role} = 1 and {SITE} = 2 and {pageno} > 1') -Context @{ role = 1 } -WarningVariable warnings -WarningAction SilentlyContinue
        $warnings | Should -BeNullOrEmpty
    }
    It 'takes only patterns that the browser reads as they are meant: <Pattern>' -ForEach @(
        foreach ($wrong in '(?i)^a', '(?i:a)', '(?#x)a', '(?>a)', '(?(a)b|c)', "(?'n'a)", '\Aa\z', '[a-z-[aeiou]]', '\p{L}+', '(a') { @{ Pattern = $wrong; IsSound = $false } }
        foreach ($sound in '^CHG\d{7}$', '(?:a|b)', '(?=a)', '(?<!a)b', '(?<name>a)', '\\Aa', '[^]', '\(?i\)?', '[a-c][d-f]') { @{ Pattern = $sound; IsSound = $true } }
    ) {
        $field = { New-UDSurveyField -Name a -Pattern $Pattern }.GetNewClosure()
        $definition = @{ elements = @(@{ type = 'text'; name = 'a'; validators = @(@{ type = 'regex'; regex = $Pattern }) }) }
        if ($IsSound) { (Definition (New-UDSurvey -Content $field)).pages[0].elements[0].validators[0].regex | Should -BeExactly $Pattern; New-UDSurvey -Definition $definition | Should -Not -BeNullOrEmpty; return }
        { New-UDSurvey -Content $field } | Should -Throw -ErrorId 'UDSurvey.Pattern*'
        { New-UDSurvey -Definition $definition } | Should -Throw -ErrorId 'UDSurvey.Definition*'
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
        @{ Case = 'options without a value'; Id = 'Options'; Content = { New-UDSurveyField -Name a -Type Select -Options @([pscustomobject]@{ x = 1 }) } }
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
    It 'takes $Context and $Item in a list script that sets them itself: <_>' -ForEach @(
        { foreach ($item in Get-It) { $item.a } }
        { Get-It | ForEach-Object { $item = $_; $item.a } }
        { Get-It -PipelineVariable item | ForEach-Object { $item.a } }
        { $context = $EventData.Context; $context.a }
        { [object]$Context, $rest = Get-It; $Context.a }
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
