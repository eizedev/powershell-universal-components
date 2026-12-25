#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Tour outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs. The browser side: tests/js/tour*.test.js.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:folder = Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Tour'
    $script:module = Import-Module (Join-Path $script:folder 'PowerShellUniversal.Component.Tour.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe 'The components' {
    It '<Type>: returns the plugin hashtable, and leaves out what nobody set' -ForEach @(
        @{ Type = 'ud-tour'; Keys = 'steps'; Make = { New-UDTour -Id x -Steps { New-UDTourStep 'Title' } } }
        @{ Type = 'ud-highlight'; Keys = @(); Make = { New-UDHighlight -Id x } }
        @{ Type = 'ud-hint-group'; Keys = 'hints'; Make = { New-UDHintGroup -Id x -Hints { New-UDHint search 'Title' } } }
        @{ Type = 'ud-checklist'; Keys = 'items'; Make = { New-UDChecklist -Id x -Items { New-UDChecklistItem 'Title' } } }
    ) {
        $component = & $Make
        $component.type | Should -Be $Type
        $component.id | Should -Be 'x'
        $component.isPlugin | Should -BeTrue
        $component.assetId | Should -Be 'asset-under-test'
        $component.Keys | Sort-Object | Should -Be (@('assetId', 'id', 'isPlugin', 'type') + $Keys | Sort-Object)
    }
    It 'takes one part, several, an array and none where that makes sense, always as a list' {
        $one = New-UDTourStep 'One'
        , (New-UDTour -Id x -Steps $one).steps | Should -BeOfType [array]
        (New-UDTour -Id x -Steps $one, $one).steps | Should -HaveCount 2
        (New-UDTour -Id x -Steps { foreach ($title in 'a', 'b', 'c') { New-UDTourStep $title } }).steps.title | Should -Be 'a', 'b', 'c'
        , (New-UDHintGroup -Id x -Hints { }).hints | Should -BeOfType [array]
        , (New-UDHintGroup -Id x -Hints $null).hints | Should -BeOfType [array]
        ConvertTo-Json (New-UDHintGroup -Id x -Hints { New-UDHint search 'Title' }).hints -Compress | Should -BeLike '`[*'
    }
    It 'passes a switch as a boolean, also one set to $false, and a zero' {
        $tour = New-UDTour -Id x -AutoStart -NoClose:$false -StagePadding 0 -Buttons @() -Steps { New-UDTourStep 'Title' }
        $tour.autoStart | Should -BeOfType [bool]
        $tour.noClose | Should -BeFalse
        $tour.stagePadding | Should -Be 0
        $tour.ContainsKey('buttons') | Should -BeTrue
    }
    It 'never sends the prop hidden, with which PSU leaves the component out' {
        $group = New-UDHintGroup -Id x -Hidden -Hints { New-UDHint search 'Title' }
        $group.startHidden | Should -BeTrue
        $group.ContainsKey('hidden') | Should -BeFalse
    }
    It 'keeps the components of -Content as a list' {
        $content = { @{ type = 'mu-chip' } }
        , (New-UDTourStep -Content $content).content | Should -BeOfType [array]
        , (New-UDHint search -Content $content).content | Should -BeOfType [array]
        , (New-UDHighlight -Id x -Content $content).content | Should -BeOfType [array]
    }
}

Describe 'Scripts of the app' {
    It 'registers each under an id of its own, those of steps as props of the tour' {
        $step = New-UDTourStep 'Name' -OnCheck { 'check' } -OnEnter { 'enter' }
        $tour = New-UDTour -Id welcome -Steps (New-UDTourStep 'First'), $step -OnFinish { 'end' }
        $tour.onFinish.RegisteredId | Should -Be 'welcome-onFinish'
        $tour.steps[1].onCheck | Should -Be 'step1OnCheck'
        $tour.step1OnCheck.RegisteredId | Should -Be 'welcome-step1OnCheck'
        $tour.step1OnEnter.RegisteredId | Should -Be 'welcome-step1OnEnter'
        # an id with a letter PSU's address cannot hold
        $odd = New-UDTour -Id 'orders #1' -Steps (New-UDTourStep 'Name' -OnEnter { 1 }) -OnFinish { 'end' }
        $odd.onFinish.RegisteredId | Should -Be 'orders_20__23_1-onFinish'
        $odd.step0OnEnter.RegisteredId | Should -Be 'orders_20__23_1-step0OnEnter'
        # the step itself stays as it was, so an app can use it in two tours
        $step.onCheck | Should -BeOfType [Endpoint]
        $list = New-UDChecklist -Id first -Items { New-UDChecklistItem 'One' -OnClick { 1 } }
        $list.item0OnClick.RegisteredId | Should -Be 'first-item0OnClick'
        $list.items[0].onClick | Should -Be 'item0OnClick'
    }
}

Describe 'The id of a script' {
    It 'has no letter that would cut the address PSU calls: <Id>' -ForEach @{ Id = 'orders #1'; Safe = 'orders_20__23_1-onFinish' }, @{ Id = 'a?b/c'; Safe = 'a_3f_b_2f_c-onFinish' }, @{ Id = 'first-steps.1'; Safe = 'first-steps.1-onFinish' } {
        InModuleScope PowerShellUniversal.Component.Tour -Parameters $_ { Get-UDTourEndpointId -Id $Id -Prop onFinish | Should -BeExactly $Safe }
    }
}

Describe 'What does not fit together' {
    It 'refuses <Case>' -ForEach @(
        @{ Case = 'a tour without a step'; Id = 'Parts'; Call = { New-UDTour -Id x -Steps { } } }
        @{ Case = 'a checklist without an item'; Id = 'Parts'; Call = { New-UDChecklist -Id x -Items { } } }
        @{ Case = 'a hint as a step'; Id = 'Parts'; Call = { New-UDTour -Id x -Steps { New-UDHint search 'Title' } } }
        @{ Case = 'another component as an item'; Id = 'Parts'; Call = { New-UDChecklist -Id x -Items { @{ type = 'mu-typography' } } } }
        @{ Case = 'two steps with one name'; Id = 'Name'; Call = { New-UDTour -Id x -Steps { New-UDTourStep a -Name n; New-UDTourStep b -Name N } } }
        @{ Case = 'two hints at one element without names'; Id = 'Name'; Call = { New-UDHintGroup -Id x -Hints { New-UDHint search a; New-UDHint search b } } }
        @{ Case = 'two items with one title and no name'; Id = 'Name'; Call = { New-UDChecklist -Id x -Items { New-UDChecklistItem a; New-UDChecklistItem a } } }
        @{ Case = '-RepeatUntilFinished without -AutoStart'; Id = 'AutoStart'; Call = { New-UDTour -Id x -RepeatUntilFinished -Steps { New-UDTourStep a } } }
        @{ Case = 'an empty step'; Id = 'Step'; Call = { New-UDTourStep -Element search } }
        @{ Case = '-AdvanceOn without -Element'; Id = 'Step'; Call = { New-UDTourStep a -AdvanceOn Click } }
        @{ Case = '-ExpectedValue without -AdvanceOn'; Id = 'Step'; Call = { New-UDTourStep a -Element search -ExpectedValue b } }
        @{ Case = '-Key without KeyPress'; Id = 'Step'; Call = { New-UDTourStep a -Element search -AdvanceOn Click -Key Enter } }
        @{ Case = '-ExpectedValue with -ExpectedPattern'; Id = 'Step'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedValue b -ExpectedPattern c } }
        @{ Case = 'a pattern the browser cannot read'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?<=a)b(' } }
        @{ Case = 'an empty hint'; Id = 'Hint'; Call = { New-UDHint search } }
        @{ Case = '-NoButton with -Tour'; Id = 'Hint'; Call = { New-UDHint search a -NoButton -Tour x } }
        @{ Case = '-Tour with -Href'; Id = 'Item'; Call = { New-UDChecklistItem a -Tour x -Href '/orders' } }
        @{ Case = 'a script as an address'; Id = 'Item'; Call = { New-UDChecklistItem a -Href 'javascript:alert(1)' } }
        @{ Case = 'an address without its protocol'; Id = 'Item'; Call = { New-UDChecklistItem a -Href '//example.com' } }
        @{ Case = 'a pattern only .NET reads'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?i)srv' } }
        @{ Case = 'a class without some of its letters'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '^[a-z-[aeiou]]+$' } }
        @{ Case = 'a class without a bracket'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '[a-[]]]' } }
        @{ Case = 'a class in a class'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '[[-[a]]' } }
        @{ Case = 'a number that stands for a group'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '\1(a)' } }
        @{ Case = 'a control sign without its letter'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern 'a\c[b]' } }
        @{ Case = 'a group named in quotes'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern "(?<a>x)\k'a'" } }
        @{ Case = 'a class that begins with its end'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '[a[]x[^]a]' } }
        @{ Case = 'a start that repeats'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '^*a' } }
        @{ Case = 'a look back that repeats'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?<=(a))*b' } }
        @{ Case = 'a look back with groups in groups that repeats'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?<=a(b(c)))+x' } }
        @{ Case = 'a look back with a bracket in it that repeats'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?<=a\))+x' } }
        @{ Case = 'the escape sign'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern 'a\e' } }
        @{ Case = 'two groups of one name'; Id = 'Pattern'; Call = { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern '(?<a>x)(?<a>y)' } }
        @{ Case = 'an address with a tab in it'; Id = 'Item'; Call = { New-UDChecklistItem a -Href "/`t/example.com" } }
        @{ Case = 'a tour with -NoClose and -OverlayClick Close'; Id = 'NoClose'; Call = { New-UDTour -Id x -NoClose -OverlayClick Close -Steps { New-UDTourStep a } } }
        @{ Case = 'a tour with -NoClose and -Buttons Close'; Id = 'NoClose'; Call = { New-UDTour -Id x -NoClose -Buttons Next, Close -Steps { New-UDTourStep a } } }
        @{ Case = 'a tour with -NoClose and a step with -Buttons Close'; Id = 'NoClose'; Call = { New-UDTour -Id x -NoClose -Steps { New-UDTourStep a -Buttons Close } } }
        @{ Case = '-NoClose with -OverlayClick Close'; Id = 'NoClose'; Call = { New-UDHighlight -Id x -NoClose -OverlayClick Close } }
    ) {
        $Call | Should -Throw -ErrorId "UDTour.$Id*"
    }
}

Describe '-ExpectedPattern' {
    It 'takes <_>, which .NET and the browser read alike' -ForEach '^SRV-[0-9]{3}$', '^[A-Z]{3}-[0-9]+$', 'web-[ab]', '^[\w.-]+@[a-z-]+$', '\^+a\$*', '\bsrv(?=-)', '(?<=x\)+)y', '(?<!\(a\)+)b', '[^\]]+', '[^\(]+', '[\]]', '[\[\]]', '[\<b>]', '^\[[^\]]+\]$', '^\(?\d{3}\)?[- ]?\d{4}$', '^\[?INC-\d+\]?$', '^\\?\\?srv', '\b\(?x' {
        (New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern $_).expectedPattern | Should -Be $_
    }
}

Describe 'The message about -ExpectedPattern' {
    It 'names the part of <Pattern> as the author wrote it' -ForEach @(
        @{ Pattern = '\(\d+\) (?<=\$)+x'; Part = '(?<=\$)+' }
        @{ Pattern = '[\w.]+ (?<a>x)\<a>-'; Part = '\<a>' }
        @{ Pattern = '\.[a-z-[aeiou]]'; Part = '[a-z-[' }
    ) {
        { New-UDTourStep a -Element search -AdvanceOn Input -ExpectedPattern $Pattern } | Should -Throw -ExpectedMessage "*does not read '$([WildcardPattern]::Escape($Part))' as*"
    }
}

Describe 'An empty -StorageKey' {
    It 'warns, for $User is empty where nobody signs in, and still builds the component' {
        $tour = New-UDTour -Id x -StorageKey '' -Steps { New-UDTourStep a } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -BeLike '*-StorageKey is empty*'
        $tour.id | Should -Be 'x'
    }
}

Describe '-Labels' {
    It 'takes together exactly the texts of labels.js, and names them for an unknown one' {
        $source = Get-Content -LiteralPath (Join-Path $script:folder 'Components' 'labels.js') -Raw
        $english = [regex]::Match($source, '(?s)ENGLISH = Object\.freeze\(\{(.*?)\}\);').Groups[1].Value
        $keys = [regex]::Matches($english, '(?m)^\s+(\w+):').ForEach({ $_.Groups[1].Value })
        $known = foreach ($call in { New-UDTour -Id x -Steps { New-UDTourStep a } -Labels @{ zz = 1 } }, { New-UDHighlight -Id x -Labels @{ zz = 1 } }, { New-UDHintGroup -Id x -Hints { } -Labels @{ zz = 1 } }, { New-UDChecklist -Id x -Items { New-UDChecklistItem a } -Labels @{ zz = 1 } }) {
            $problem = $call | Should -Throw -ErrorId 'UDTour.Labels*' -PassThru
            [regex]::Match($problem.Exception.Message, 'It takes: (.*)\.$').Groups[1].Value -split ', '
        }
        $known | Sort-Object -Unique | Should -Be ($keys | Sort-Object)
        (New-UDTour -Id x -Labels @{ next = 'Go on' } -Steps { New-UDTourStep a }).labels.next | Should -Be 'Go on'
    }
}

Describe 'The commands for a running app' {
    BeforeAll {
        & $script:module { function script:Set-UDElement { param($Id, $Properties) $script:Sent = @{ Id = $Id; Command = $Properties.command | ConvertFrom-Json } } }
        function script:Sent([scriptblock]$Call) { & $script:module { $Script:Sent = $null }; $null = & $Call; & $script:module { $Script:Sent } }
    }
    AfterAll { & $script:module { Remove-Item -Path function:Set-UDElement, variable:Sent -ErrorAction Ignore } }

    It '<Call> sends <Action>' -ForEach @(
        @{ Action = 'start'; Call = { Start-UDTour x }; Rest = @{} }
        @{ Action = 'start'; Call = { Start-UDTour x -Step search }; Rest = @{ step = 'search' } }
        @{ Action = 'stop'; Call = { Stop-UDTour x }; Rest = @{} }
        @{ Action = 'next'; Call = { Step-UDTour x -From search }; Rest = @{ from = 'search' } }
        @{ Action = 'nudge'; Call = { Show-UDTourMessage x 'Not yet.' }; Rest = @{ text = 'Not yet.' } }
        @{ Action = 'reset'; Call = { Reset-UDTour x }; Rest = @{} }
        @{ Action = 'show'; Call = { Show-UDHighlight x -Element Search -HideAfter 0 }; Rest = @{ changes = @{ element = 'Search'; hideAfter = 0 } } }
        @{ Action = 'hide'; Call = { Hide-UDHighlight x }; Rest = @{} }
        @{ Action = 'open'; Call = { Set-UDHintGroup x -Open search }; Rest = @{ hint = 'search' } }
        @{ Action = 'dismiss'; Call = { Set-UDHintGroup x -Dismiss search }; Rest = @{ hint = 'search' } }
        @{ Action = 'restore'; Call = { Set-UDHintGroup x -Restore }; Rest = @{} }
        @{ Action = 'restore'; Call = { Set-UDHintGroup x -Restore -Name search }; Rest = @{ hint = 'search' } }
        @{ Action = 'complete'; Call = { Set-UDChecklist x -Complete one }; Rest = @{ items = @('one') } }
        @{ Action = 'uncomplete'; Call = { Set-UDChecklist x -Uncomplete one, two }; Rest = @{ items = @('one', 'two') } }
        @{ Action = 'reset'; Call = { Set-UDChecklist x -Reset }; Rest = @{} }
    ) {
        $sent = Sent $Call
        $sent.Id | Should -Be 'x'
        $sent.Command.action | Should -Be $Action
        $sent.Command.PSObject.Properties.Name | Sort-Object | Should -Be (@('action', 'id') + $Rest.Keys | Sort-Object)
        foreach ($key in $Rest.Keys) { ConvertTo-Json $sent.Command.$key -Compress | Should -Be (ConvertTo-Json $Rest[$key] -Compress) }
        # the same call twice is two commands
        (Sent $Call).Command.id | Should -Not -Be $sent.Command.id
    }
    It 'sends nothing for a switch set to $false, or with -WhatIf' {
        Sent { Set-UDHintGroup x -Show:$false } | Should -BeNullOrEmpty
        Sent { Set-UDChecklist x -Open:$false } | Should -BeNullOrEmpty
        Sent { Reset-UDTour x -WhatIf } | Should -BeNullOrEmpty
    }
}
