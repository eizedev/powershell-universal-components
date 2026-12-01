#Requires -Version 7.4
# Pester tests for the help "How do I...?" of New-UDPivotReport (-Help, -HelpTopics, -HelpQuestions,
# -HelpDocs, #283): the props pivotkit-react gets and the errors an app author sees. The list of
# built-in questions is checked against the installed pivotkit-react in Build-Module.Tests.ps1.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:pivotDir = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Pivot'
    $script:module = Import-Module (Join-Path $script:pivotDir 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:rows = @([pscustomobject]@{ Team = 'A'; Hours = 1.5 })
    $script:builtInIds = & $script:module { $Script:HelpTopicIds }
    function Get-HelpTopic { param($Component) $Component.helpTopics | ConvertFrom-Json -Depth 8 }

}

Describe 'New-UDPivotReport -Help' {
    It 'without the help parameters: the help as pivotkit has it, every built-in question but share' {
        $c = New-UDPivotReport -Data $rows
        $c.ContainsKey('help') | Should -BeFalse
        $c.ContainsKey('helpDocsUrl') | Should -BeFalse
        $c.ContainsKey('helpDocsMap') | Should -BeFalse
        $topics = Get-HelpTopic $c
        $topics.builtIn | Should -Be @($builtInIds | Where-Object { $_ -ne 'share' })
        @($topics.own).Count | Should -Be 0
    }

    It '-Help On, More and Off in pivotkit''s spelling; Off sends no questions and refuses them' {
        (New-UDPivotReport -Data $rows -Help On).help | Should -BeExactly 'on'
        (New-UDPivotReport -Data $rows -Help more).help | Should -BeExactly 'more'
        $off = New-UDPivotReport -Data $rows -Help Off
        $off.help | Should -BeExactly 'off'
        $off.ContainsKey('helpTopics') | Should -BeFalse
        { New-UDPivotReport -Data $rows -Help Off -HelpTopics filter } | Should -Throw '*-HelpTopics needs the help*'
        { New-UDPivotReport -Data $rows -Help Off -HelpDocs Off } | Should -Throw '*-HelpDocs needs the help*'
        { New-UDPivotReport -Data $rows -Help Sometimes } | Should -Throw
    }

    It '-HelpTopics: All, None or ids in pivotkit''s spelling and order; share only when named' {
        (Get-HelpTopic (New-UDPivotReport -Data $rows -HelpTopics All)).builtIn | Should -Not -Contain 'share'
        (Get-HelpTopic (New-UDPivotReport -Data $rows -HelpTopics TOP-N, Filter, share)).builtIn | Should -BeExactly @('filter', 'top-n', 'share')
        # one id stays a list in JSON
        (New-UDPivotReport -Data $rows -HelpTopics chart).helpTopics | Should -Match '"builtIn":\["chart"\]'
        { New-UDPivotReport -Data $rows -HelpTopics All, filter } | Should -Throw '*alone*'
        { New-UDPivotReport -Data $rows -HelpTopics filtre } | Should -Throw '*"filtre"*add-field*full-screen*'
        { New-UDPivotReport -Data $rows -HelpTopics None } | Should -Throw '*without a question*'
        { New-UDPivotReport -Data $rows -HelpTopics @() } | Should -Throw '*without a question*'
        $none = Get-HelpTopic (New-UDPivotReport -Data $rows -HelpTopics None -HelpQuestions @{ Id = 'access'; Question = 'Who?'; Answer = 'IT.' })
        $none.builtIn | Should -BeFalse
    }

    It '-HelpQuestions: pivotkit''s own questions as JSON text, ids as written, texts per language, Show me on an element' {
        $c = New-UDPivotReport -Data $rows -Locale de-DE -HelpQuestions @(
            @{ Id = 'Access'; Question = @{ en = 'Who may see this data?'; DE = 'Wer darf diese Daten sehen?' }; Answer = "Your team lead.`nAsk them."; Group = 'Access'; Docs = 'https://intranet.example/access' }
            @{ Id = 'request_form'; Question = 'Where do I ask?'; Answer = 'Use the form.'; Docs = $false; Show = 'request-form'; ShowText = @{ en = 'Fill in this form.' } }
        )
        $c.helpTopics | Should -Match '"id":"Access"' -Because 'PSU camelCases object keys, never JSON text'
        $own = @((Get-HelpTopic $c).own)
        $own.Count | Should -Be 2
        $own[0].question.de | Should -Be 'Wer darf diese Daten sehen?'
        $own[0].answer | Should -Be "Your team lead.`nAsk them."
        $own[0].group | Should -Be 'Access'
        $own[0].docs | Should -Be 'https://intranet.example/access'
        $own[0].PSObject.Properties.Name | Should -Not -Contain 'show'
        $own[1].docs | Should -BeFalse
        $own[1].show.target | Should -Be 'request-form'
        $own[1].show.text.en | Should -Be 'Fill in this form.'
        $own[1].show.text.PSObject.Properties.Name | Should -Not -Contain 'de'
    }

    It '-HelpQuestions: an unknown key, a missing text, a wrong or taken id is an error that names the question' {
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = 'Q'; Answer = 'A'; Target = 'x' } } | Should -Throw '*-HelpQuestions`[0`]: unknown key "Target"*Show*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = 'Q' } } | Should -Throw '*`[0`].Answer: expected a text*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = ' '; Answer = 'A' } } | Should -Throw '*Question: no text*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = @{ de = 'Frage' }; Answer = 'A' } } | Should -Throw '*needs en*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = @{ en = 'Q'; fr = 'Q' }; Answer = 'A' } } | Should -Throw '*unknown language "fr"*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a.b'; Question = 'Q'; Answer = 'A' } } | Should -Throw '*Id "a.b"*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'filter'; Question = 'Q'; Answer = 'A' } } | Should -Throw '*built-in*'
        { New-UDPivotReport -Data $rows -HelpQuestions @(@{ Id = 'a'; Question = 'Q'; Answer = 'A' }, @{ Id = 'a'; Question = 'Q'; Answer = 'A' }) } | Should -Throw '*`[1`]: Id "a" is given twice*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = 'Q'; Answer = 'A'; Show = '#form' } } | Should -Throw '*Show "#form"*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = 'Q'; Answer = 'A'; ShowText = 'Here' } } | Should -Throw '*ShowText needs Show*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'a'; Question = 'Q'; Answer = 'A'; Docs = 'javascript:alert(1)' } } | Should -Throw '*no http or https address*'
        { New-UDPivotReport -Data $rows -HelpQuestions 'a question' } | Should -Throw '*expected a hashtable*'
    }

    It '-HelpDocs: Off, a base address, or question id -> address for built-in and own questions' {
        (New-UDPivotReport -Data $rows -HelpDocs Off).helpDocsUrl | Should -BeFalse
        (New-UDPivotReport -Data $rows -HelpDocs $false).helpDocsUrl | Should -BeFalse
        (New-UDPivotReport -Data $rows -HelpDocs 'https://intranet.example/pivot/').helpDocsUrl | Should -Be 'https://intranet.example/pivot/'
        (New-UDPivotReport -Data $rows -HelpDocs '/docs/pivot/').helpDocsUrl | Should -Be '/docs/pivot/'
        $c = New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'Access'; Question = 'Q'; Answer = 'A' } -HelpDocs @{ 'TOP-N' = 'https://intranet.example/top'; Access = '/help/access' }
        $c.ContainsKey('helpDocsUrl') | Should -BeFalse
        $map = $c.helpDocsMap | ConvertFrom-Json -AsHashtable
        $map['top-n'] | Should -Be 'https://intranet.example/top'
        $map['Access'] | Should -Be '/help/access'
        { New-UDPivotReport -Data $rows -HelpDocs @{ topn = 'https://x.example/' } } | Should -Throw '*"topn" is no question*'
        { New-UDPivotReport -Data $rows -HelpQuestions @{ Id = 'Access'; Question = 'Q'; Answer = 'A' } -HelpDocs @{ access = '/a' } } | Should -Throw '*"access" is no question*' -Because 'pivotkit compares own ids exactly'
        { New-UDPivotReport -Data $rows -HelpDocs 'ftp://x.example/' } | Should -Throw '*no http or https address*'
        { New-UDPivotReport -Data $rows -HelpDocs "java`nscript:alert(1)" } | Should -Throw '*control character*'
        { New-UDPivotReport -Data $rows -HelpDocs 42 } | Should -Throw '*expected Off, an address*'
    }
}
