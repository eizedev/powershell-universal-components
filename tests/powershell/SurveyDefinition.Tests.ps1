#Requires -Version 7.4
# Pester tests for what New-UDSurvey accepts of a SurveyJS definition and of -Context, and what of it
# goes to the browser. The commands themselves: Survey.Tests.ps1.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Survey' 'PowerShellUniversal.Component.Survey.psm1') -Force -PassThru
    & $module { $Script:AssetId = 'asset-under-test' }
    function script:Definition($Survey) { $Survey.definition | ConvertFrom-Json -AsHashtable }
}

Describe 'New-UDSurvey -Definition' {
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
  "title": "2026-12-24T00:00:00", "navigateToUrl": "/x", "navigateToUrlOnCondition": [], "cookieName": "c", "surveyId": "s",
  "surveyPostId": "p", "clientId": "i", "showBrandInfo": true,
  "elements": [{ "type": "text", "name": "Host", "title": "it's", },],
}
'@
        $s.definition | Should -BeLike '{"title":"2026-12-24T00:00:00","elements":`[{"type":"text","name":"Host","title":"it*s"}`]}'
        "$warnings" | Should -BeLike '*navigateToUrl, navigateToUrlOnCondition, cookieName, surveyId, surveyPostId, clientId, showBrandInfo*'
        { New-UDSurvey -Definition "{'elements':[{'type':'text','name':'a'}]}" } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
        { New-UDSurvey -Definition '{"title":"a","title":"b","elements":[{"type":"text","name":"a"}]}' } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
    }
    It 'reads no name from braces around a long text, and refuses one in a condition' {
        $long = 'a.' * 20000
        # each limit alone: more than 10 short parts, and more than 200 characters in two
        $parts, $wide = ('p.' * 11 + 'p'), "$('w' * 120).$('w' * 120)"
        $context = @{ a = 1; p = @{ p = 1 }; ('w' * 120) = @{ ('w' * 120) = 1 } }
        foreach ($name in $long, $parts, $wide) { (New-UDSurvey -Definition @{ title = "{$name}"; elements = @(@{ type = 'text'; name = 'a' }) } -Context $context).context | Should -Be '{"a":1}' }
        $many = -join (1..1001).ForEach({ "{n$_}" })
        { New-UDSurvey -Definition @{ title = $many; elements = @(@{ type = 'text'; name = 'a' }) } } | Should -Throw -ErrorId 'UDSurvey.Definition*'
        foreach ($condition in "{$long} = 1", "{$('a.' * 11)} = 1", "{$('a' * 201)} = 1", ("{a} = 1$(' or {a} = 1' * 2000)")) {
            { New-UDSurvey -Definition @{ elements = @(@{ type = 'text'; name = 'a'; visibleIf = $condition }) } } | Should -Throw -ErrorId 'UDSurvey.Definition*'
        }
        { New-UDSurveyField -Name a -Pattern ('a' * 5001) } | Should -Throw -ErrorId 'UDSurvey.Pattern*'
    }
    It 'takes an address only as text, or one per language where SurveyJS translates it' {
        $places = @{
            'logo'                               = { @{ logo = $args[0]; elements = @(@{ type = 'text'; name = 'a' }) } }
            'backgroundImage'                    = { @{ backgroundImage = $args[0]; elements = @(@{ type = 'text'; name = 'a' }) } }
            'elements[0].imageLink'              = { @{ elements = @(@{ type = 'image'; name = 'a'; imageLink = $args[0] }) } }
            'elements[0].choices[0].imageLink'   = { @{ elements = @(@{ type = 'imagepicker'; name = 'a'; choices = @(@{ value = 1; imageLink = $args[0] }) }) } }
            'elements[0].backgroundImage'        = { @{ elements = @(@{ type = 'signaturepad'; name = 'a'; backgroundImage = $args[0] }) } }
            'elements[0].columns[0].imageLink'   = { @{ elements = @(@{ type = 'matrixdynamic'; name = 'a'; columns = @(@{ name = 'c'; cellType = 'image'; imageLink = $args[0] }) }) } }
            'elements[0].choicesByUrl.url'       = { @{ elements = @(@{ type = 'dropdown'; name = 'a'; choicesByUrl = @{ url = $args[0] } }) } }
        }
        foreach ($place in $places.Keys) {
            $isTranslated = $place -match '(logo|imageLink)$'
            New-UDSurvey -Definition (& $places[$place] '/a.png') | Should -Not -BeNullOrEmpty
            if ($isTranslated) { New-UDSurvey -Definition (& $places[$place] @{ default = '/a.png'; de = '/b.png' }) | Should -Not -BeNullOrEmpty }
            $wrong = @(, @('/a.png')), @{ default = @('/a.png') }, 5
            foreach ($value in $wrong + $(if (-not $isTranslated) { @{ default = '/a.png' } })) {
                $problem = { New-UDSurvey -Definition (& $places[$place] $value) } | Should -Throw -ErrorId 'UDSurvey.Definition*' -PassThru -Because $place
                $problem.Exception.Message.Contains("${place}: takes an address as text") | Should -BeTrue -Because $problem.Exception.Message
            }
        }
    }
    It 'takes no address for a colour or a size' {
        foreach ($wrong in 'url(https://cdn.example.com/x)', 'image-set("/x" 1x)', 'u\72l(/x)') {
            foreach ($key in 'idleFillColor', 'hoverStrokeWidth', 'minWidth') {
                { New-UDSurvey -Definition @{ elements = @(@{ type = 'imagemap'; name = 'a'; $key = $wrong }) } } | Should -Throw "*elements?0?.${key}: takes a colour or a size*" -Because $wrong
            }
        }
        { New-UDSurvey -Definition @{ elements = @(@{ type = 'imagemap'; name = 'a'; idleFillColor = @{ default = 'url(//cdn.example.com/x)' } }) } } | Should -Throw '*takes a colour or a size*'
        New-UDSurvey -Definition @{ elements = @(@{ type = 'imagemap'; name = 'a'; idleFillColor = 'rgb(1, 2, 3)'; minWidth = 'calc(100% - 2px)' }) } | Should -Not -BeNullOrEmpty
        New-UDSurvey -Definition @{ elements = @(@{ type = 'imagemap'; name = 'a'; idleFillColor = 'var(--x, "a")'; minWidth = "calc(1px)`n" }) } | Should -Not -BeNullOrEmpty
    }
    It 'takes the keys of every mask, and still names one it does not know' {
        foreach ($mask in @{ maskType = 'currency'; maskSettings = @{ prefix = 'EUR '; suffix = ' net'; precision = 0 } }, @{ maskType = 'datetime'; maskSettings = @{ patternPreset = 'x'; min = '2027-01-01' } }) {
            $field = @{ type = 'text'; name = 'budget' } + $mask
            (Definition (New-UDSurvey -Definition @{ elements = @($field) })).elements[0].maskSettings.Count | Should -Be $mask.maskSettings.Count
        }
        $wrong = @{ elements = @(@{ type = 'text'; name = 'budget'; maskType = 'currency'; maskSettings = @{ prefx = 'EUR ' } }) }
        { New-UDSurvey -Definition $wrong } | Should -Throw '*elements`[0`].maskSettings.prefx: SurveyJS knows no key*'
    }
    It 'takes no text that JavaScript keeps for itself where the text is the value: <_>' -ForEach '__proto__', 'constructor', 'prototype' {
        $entry = @{ text = $_ }
        foreach ($field in @{ type = 'dropdown'; choices = @($entry) }, @{ type = 'rating'; rateValues = @($entry) }, @{ type = 'matrix'; columns = @('a'); rows = @($entry) }, @{ type = 'matrix'; columns = @($entry); rows = @('a') }, @{ type = 'matrixdropdown'; columns = @(@{ name = 'c' }); rows = @($entry) }) {
            $field.name = 'f'
            { New-UDSurvey -Definition @{ elements = @($field) } } | Should -Throw '*JavaScript keeps the name*' -Because ($field | ConvertTo-Json -Depth 5)
        }
        $entry.value = 'a'
        $warned = @{ type = 'text'; name = 'g'; validators = @(@{ type = 'numeric'; text = $_ }) }
        { New-UDSurvey -Definition @{ elements = @(@{ type = 'dropdown'; name = 'f'; choices = @($entry) }, $warned) } } | Should -Not -Throw
    }
    It 'takes no name that JavaScript keeps for itself: <_>' -ForEach '__proto__', 'constructor', 'prototype' {
        $name = $_
        $field = @{ type = 'text'; name = 'a' }
        $places = @(
            @{ type = 'text'; name = $name }, @{ type = 'text'; name = " $name " }, @{ type = 'text'; name = $name.Insert(3, '|') }, @{ type = 'text'; name = 'b'; valueName = $name }
            foreach ($row in $name, "$name|Text", @{ value = $name; text = 'Text' }, @(, @($name))) { @{ type = 'matrixdropdown'; name = 'b'; rows = @($row); columns = @(@{ name = 'c' }) } }
            @{ type = 'matrixdynamic'; name = 'b'; columns = @(@{ name = $name }) }, @{ type = 'matrix'; name = 'b'; columns = @($name); rows = 1, 2 }, @{ type = 'matrix'; name = 'b'; columns = @(1); cells = @{ $name = @{ '1' = 'x' } } }
            @{ type = 'multipletext'; name = 'b'; items = @(@{ name = $name }) }, @{ type = 'radiogroup'; name = 'b'; choices = @(1, $name) }, @{ type = 'rating'; name = 'b'; rateValues = @($name) }
            @{ type = 'paneldynamic'; name = 'b'; templateElements = @(@{ type = 'text'; name = $name }) }, @{ type = 'text'; name = 'b'; title = @{ $name = 'x' } }, @{ type = 'text'; name = 'b'; defaultValue = @{ $name = 1 } }
        )
        foreach ($place in $places) { { New-UDSurvey -Definition @{ elements = @($field, $place) } } | Should -Throw '*JavaScript keeps*' -Because ($place | ConvertTo-Json -Depth 5 -Compress) }
        foreach ($more in @{ calculatedValues = @(@{ name = $name; expression = '1' }) }, @{ triggers = @(@{ type = 'setvalue'; expression = '1 = 1'; setToName = $name; setValue = 1 }) }) { { New-UDSurvey -Definition (@{ elements = @($field) } + $more) } | Should -Throw '*JavaScript keeps*' }
        { New-UDSurvey -Content { New-UDSurveyField -Name $name } } | Should -Throw '*JavaScript keeps*'
        { New-UDSurveyField -Name a -Type Radio -Options 'x', $name } | Should -Throw '*JavaScript keeps*'
        # in data it is left out
        $group = @{ type = 'paneldynamic'; name = 'a'; templateElements = @(@{ type = 'text'; name = 'b' }) }
        foreach ($context in @{ a = @(@{ $name = 1; b = 2 }); $name = 1 }, ('{"a":[{"' + $name + '":{"b":1},"b":2}],"' + $name + '":1}')) {
            (New-UDSurvey -Definition @{ elements = @($group) } -Context $context).context | Should -Be '{"a":[{"b":2}]}'
            InModuleScope PowerShellUniversal.Component.Survey -Parameters @{ Context = $context } { param($Context) ConvertTo-UDSurveyContext $Context } | Should -Be '{"a":[{"b":2}]}' -Because 'Set-UDSurvey does the same'
        }
        # as an answer or a text it is a word like any other
        $s = New-UDSurvey -Content { New-UDSurveyField -Name a -Label $name -Value $name } -Context @{ a = $name; $name = 1 }
        $s.context | Should -Be ('{"a":"' + $name + '"}')
    }
    It 'leaves out the components of an option, and names them in a warning' {
        $definition = @{ elements = @(@{ type = 'dropdown'; name = 'a'; choices = @(1); itemComponent = 'x'; inputFieldComponent = 'y' }, @{ type = 'matrix'; name = 'm'; rows = @('itemComponent'); columns = @(1); defaultValue = @{ itemComponent = 1 } }) }
        New-UDSurvey -Definition $definition -WarningVariable warnings -WarningAction SilentlyContinue | Should -Not -BeNullOrEmpty
        "$warnings" | Should -Match 'elements\[0\]\.itemComponent'
        "$warnings" | Should -Match 'elements\[0\]\.inputFieldComponent'
        "$warnings" | Should -Not -Match 'elements\[1\]'
    }
    It 'refuses a <Type> field, which the module does not have yet, wherever it stands' -ForEach @(
        @{ Type = 'file'; Message = 'files cannot be uploaded*' }, @{ Type = 'richtext'; Message = 'the rich text field does not work*' }
    ) {
        $field = @{ type = $Type; name = 'f' }
        $places = [ordered]@{
            'elements[0]'                      = $field
            'elements[0].elements[0]'          = @{ type = 'panel'; name = 'p'; elements = @($field) }
            'elements[0].templateElements[0]'  = @{ type = 'paneldynamic'; name = 'g'; templateElements = @($field) }
            'elements[0].detailElements[0]'    = @{ type = 'matrixdynamic'; name = 'm'; detailPanelMode = 'underRow'; detailElements = @($field) }
            'elements[0].columns[0]'           = @{ type = 'matrixdynamic'; name = 'm'; columns = @(@{ name = 'c'; cellType = $Type }) }
            'elements[0]: '                    = @{ type = 'matrixdropdown'; name = 'm'; rows = @('r'); cellType = $Type; columns = @('c') }
        }
        foreach ($place in $places.GetEnumerator()) {
            { New-UDSurvey -Definition @{ elements = @($place.Value) } } | Should -Throw ('*{0}*{1}' -f [WildcardPattern]::Escape($place.Key), $Message)
        }
        { New-UDSurvey -Definition @{ pages = @(@{ name = 'one'; elements = @($field) }) } } | Should -Throw ('*pages`[0`].elements`[0`]: {0}' -f $Message)
    }
    It 'names cellType when a column of a table has a type' {
        { New-UDSurvey -Definition @{ elements = @(@{ type = 'matrixdynamic'; name = 'm'; columns = @(@{ name = 'c'; type = 'file' }) }) } } | Should -Throw '*columns`[0`].type: *"cellType"*'
    }
    It 'refuses a space between a function and its bracket, which SurveyJS cannot read' {
        $form = { param($condition) @{ elements = @(@{ type = 'text'; name = 'a' }, @{ type = 'text'; name = 'b'; visibleIf = $condition }) } }
        { New-UDSurvey -Definition (& $form 'count ({a}) > 0') } | Should -Throw '*a space between "count" and its bracket*'
        { New-UDSurvey -Definition (& $form 'count( {a} ) > 0 and ({a} = 1 or ({a} = 2))') } | Should -Not -Throw
    }
    It 'warns about names in the conditions of a definition that nothing has' {
        $form = { param($condition) @{ elements = @(@{ type = 'text'; name = 'site' }, @{ type = 'text'; name = 'b'; visibleIf = $condition }) } }
        $null = New-UDSurvey -Definition (& $form '{sitte} = ''{x}'' and {site-Comment} empty') -WarningVariable warnings -WarningAction SilentlyContinue
        "$warnings" | Should -BeLike '*sitte (elements`[1`].visibleIf).*'
        "$warnings" | Should -Not -BeLike '*{x}*'
        $null = New-UDSurvey -Definition (& $form '{role} = 1 and {SITE} = 2 and {pageno} > 1') -Context @{ role = 1 } -WarningVariable warnings -WarningAction SilentlyContinue
        $warnings | Should -BeNullOrEmpty
        $group = { param($condition) @{ elements = @(@{ type = 'paneldynamic'; name = 'disks'; templateElements = @(@{ type = 'text'; name = 'kind' }, @{ type = 'text'; name = 'gb'; visibleIf = $condition }) }, @{ type = 'matrixdynamic'; name = 'm'; columns = @(@{ name = 'c' }, @{ name = 'd'; visibleIf = '{row.c} = 1' }) }) } }
        $null = New-UDSurvey -Definition (& $group '{panel.kind} = 1 and {panel.kind-Comment} empty and {prevPanel.gb} > 1') -WarningVariable warnings -WarningAction SilentlyContinue
        $warnings | Should -BeNullOrEmpty
        foreach ($name in 'panel.knd', '#panel.knd') {
            $null = New-UDSurvey -Definition (& $group "{$name} = 1") -WarningVariable warnings -WarningAction SilentlyContinue
            "$warnings" | Should -BeLike '*panel.knd (elements`[0`].templateElements`[1`].visibleIf)*' -Because $name
        }
    }
    It 'takes only patterns that the browser reads as they are meant: <Pattern>' -ForEach @(
        foreach ($wrong in '(?i)^a', '(?i:a)', '(?#x)a', '(?>a)', '(?(a)b|c)', "(?'n'a)", '\Aa\z', '[a-z-[aeiou]]', '\p{L}+', '(?<1>a)', "(?<n>a)\k'n'", '\a', '\e', '(a') { @{ Pattern = $wrong; IsSound = $false } }
        foreach ($sound in '^CHG\d{7}$', '(?:a|b)', '(?=a)', '(?<!a)b', '(?<name>a)\k<name>', '\\Aa', '[^]', '\(?i\)?', '[a-c][d-f]') { @{ Pattern = $sound; IsSound = $true } }
    ) {
        $field = { New-UDSurveyField -Name a -Pattern $Pattern }.GetNewClosure()
        $definition = @{ elements = @(@{ type = 'text'; name = 'a'; validators = @(@{ type = 'regex'; regex = $Pattern }) }) }
        if ($IsSound) { (Definition (New-UDSurvey -Content $field)).pages[0].elements[0].validators[0].regex | Should -BeExactly $Pattern; New-UDSurvey -Definition $definition | Should -Not -BeNullOrEmpty; return }
        { New-UDSurvey -Content $field } | Should -Throw -ErrorId 'UDSurvey.Pattern*'
        { New-UDSurvey -Definition $definition } | Should -Throw -ErrorId 'UDSurvey.Definition*'
    }
}

Describe 'New-UDSurvey -Context' {
    It 'reads a star as the name it is' {
        $context = '{"*":1,"owner":"me","list":[1],"grid":{"r":{"c":1,"x":2}}}'
        $grid = @{ type = 'matrixdropdown'; name = 'grid'; columns = @(@{ name = 'c' }); rows = @('r') }
        foreach ($title in '{*}', '{#*}', '{*[0].x}') { (New-UDSurvey -Definition @{ title = $title; elements = @($grid) } -Context $context).context | Should -Not -Match 'owner|list|"x"' -Because $title }
        (New-UDSurvey -Definition @{ elements = @(@{ type = 'text'; name = '*' }) } -Context $context).context | Should -Be '{"*":1}'
        (New-UDSurvey -Definition @{ elements = @($grid) } -Context $context).context | Should -Be '{"grid":{"r":{"c":1}}}'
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
                @{ type = 'matrix'; name = 'plain'; rows = @('r1|Row one'); columns = @('x') }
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
        { New-UDSurvey -Content $field -Context '{"g":[{"b":1,"b":2}]}' } | Should -Throw -ErrorId 'UDSurvey.Context*'
        { New-UDSurvey -Content $field -Context '[1]' } | Should -Throw -ErrorId 'UDSurvey.Context*'
        { New-UDSurvey -Content $field -Context '{"owner":"\ud800"}' } | Should -Throw -ErrorId 'UDSurvey.Context*'
        { New-UDSurvey -Definition '{"title":"\ud800","elements":[{"type":"text","name":"a"}]}' } | Should -Throw -ErrorId 'UDSurvey.DefinitionJson*'
        $nested = @{ tags = @(1, @(2, @{ secret = 1 }), , @(, @{ secret = 1 })); plain = @{ R1 = 'x'; secret = 1 } }
        (New-UDSurvey -Definition $definition -Context $nested -WarningAction SilentlyContinue).context | Should -Not -Match 'secret'
        (New-UDSurvey -Definition $definition -Context $nested -WarningAction SilentlyContinue).context | Should -Match '"R1":"x"'
    }
    It 'takes no text of an option for a name the form reads, but labels, help texts, HTML and conditions' {
        $context = @{ s = 1; o = 1; l = 1; h = 1; t = 1; v = 1 }
        $sent = New-UDSurvey -Context $context -Content {
            New-UDSurveyField -Name a -Type Radio -Label '{l}' -HelperText '{h}' -Options 'Server {s}', '{o}'
        }
        $sent.context | ConvertFrom-Json -AsHashtable | ForEach-Object { $_.Keys | Sort-Object } | Should -Be 'h', 'l'
        $sent = New-UDSurvey -WarningAction SilentlyContinue -Context $context -Definition @{ elements = @(@{ type = 'html'; name = 'i'; html = '{t}' }; @{ type = 'radiogroup'; name = 'a'; choices = @('{s}', @{ value = 1; text = @{ default = '{o}' }; visibleIf = '{v} = 1' }) }) }
        $sent.context | ConvertFrom-Json -AsHashtable | ForEach-Object { $_.Keys | Sort-Object } | Should -Be 't', 'v'
    }
    It 'takes a name only where SurveyJS fills in answers' {
        $context = @{ s = 1; t = 1; c = 1; r = 1; u = 1; v = 1; e = 1; p = 1 }
        $sent = { param($element, $more = @{}) New-UDSurvey -WarningAction SilentlyContinue -Context $context -Definition (@{ elements = @(@{ name = 'a' } + $element) } + $more) }
        $filled = @(
            @{ type = 'text'; title = @{ default = '{t}'; de = '{e}' }; placeholder = '{p}' }
            @{ type = 'matrix'; columns = @('x'); rows = @('r1|{r}', @{ value = 2; text = '{t}' }); cells = @{ r1 = @{ x = '{c}' } } }
            @{ type = 'dropdown'; choicesByUrl = @{ url = '/list?s={s}'; path = '{p}' } }
            @{ type = 'text'; validators = @(@{ type = 'expression'; expression = '{v} = 1'; text = '{t}' }) }
        )
        $names = foreach ($element in $filled) { ((& $sent $element).context | ConvertFrom-Json -AsHashtable).Keys | Sort-Object | Join-String }
        $names | Should -Be 'ept', 'crt', 'ps', 'tv'
        foreach ($literal in @{ type = 'text'; defaultValue = '{s}' }, @{ type = 'text'; correctAnswer = '{s}' }, @{ type = 'checkbox'; defaultValue = @('{s}'); choices = @('{s}') }, @{ type = 'text'; valueName = '{s}' }, @{ type = 'text'; minWidth = '{s}' }) {
            (& $sent $literal).context | Should -Be '{}' -Because ($literal | ConvertTo-Json -Compress)
        }
        (& $sent @{ type = 'text' } @{ triggers = @(@{ type = 'setvalue'; expression = '{a} = 1'; setToName = 'a'; setValue = '{s}' }) }).context | Should -Be '{}'
        (New-UDSurvey -Content { New-UDSurveyField -Name h -Value '{s}' } -Context $context).context | Should -Be '{}'
    }
    It 'takes a row of any table, and of an object only the parts the form uses' {
        $table = [System.Data.DataTable]::new()
        $null = $table.Columns.Add('owner'), $table.Columns.Add('secret')
        $null = $table.Rows.Add('n', 's'), $table.Rows.Add('m', 's')
        $field = { New-UDSurveyField -Name owner; New-UDSurveyGroup -Name disks -Repeat -Content { New-UDSurveyField -Name owner } }
        foreach ($row in $table.Rows[0], $table.DefaultView[0]) { (New-UDSurvey -Content $field -Context $row).context | Should -Be '{"owner":"n"}' }
        foreach ($rows in $table, $table.DefaultView) { (New-UDSurvey -Content $field -Context @{ disks = $rows }).context | Should -Be '{"disks":[{"owner":"n"},{"owner":"m"}]}' }
        $file = Get-Item -LiteralPath $PSHOME
        (New-UDSurvey -Content { New-UDSurveyField -Name Name } -Context $file).context | Should -Be (@{ Name = $file.Name } | ConvertTo-Json -Compress)
        $loop = @{}
        $loop.owner = $loop
        $deep = 1
        foreach ($level in 1..30) { $deep = @{ a = $deep } }
        # its threads have a property that can only be written
        $broken = Get-Process -Id $PID
        $full = , 1 * 19000
        (New-UDSurvey -Content { New-UDSurveyField -Name owner -Type MultiSelect -Options 1 } -Context @{ owner = $full }).context.Length | Should -BeGreaterThan 19000
        foreach ($wrong in $loop, @{ owner = $file }, @{ owner = $deep }, @{ owner = $full + $full }, @{ owner = $broken }) { { New-UDSurvey -Content $field -Context $wrong } | Should -Throw -ErrorId 'UDSurvey.Context*' }
        { New-UDSurveyField -Name a -Value $loop } | Should -Throw -ErrorId 'UDSurvey.Value*'
    }
}
