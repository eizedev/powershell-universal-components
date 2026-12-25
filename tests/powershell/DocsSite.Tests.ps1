# What the documentation site makes of the commands' help (docs/site/Format-HelpText.ps1).
BeforeAll {
    . (Join-Path $PSScriptRoot '../../docs/site/Format-HelpText.ps1')
}

Describe 'Format-HelpText' {
    It 'keeps a placeholder as text: <Text>' -ForEach @(
        @{ Text = '$EventData.Context.<Name> is an array.'; Expected = '$EventData.Context.&lt;Name> is an array.' }
        @{ Text = 'https://<host name>/api/<id>'; Expected = 'https://&lt;host name>/api/&lt;id>' }
        @{ Text = 'https://example.com/<id>'; Expected = 'https://example.com/&lt;id>' }
        @{ Text = 'two <= three'; Expected = 'two &lt;= three' }
    ) {
        Format-HelpText $Text | Should -BeExactly $Expected
    }

    It 'leaves code as it is: <Text>' -ForEach @(
        @{ Text = 'Write `$Context.<field>`, not <field>.'; Expected = 'Write `$Context.<field>`, not &lt;field>.' }
        @{ Text = 'See -VisibleIf.'; Expected = 'See `-VisibleIf`.' }
    ) {
        Format-HelpText $Text | Should -BeExactly $Expected
    }

    It 'makes an address a link: <Text>' -ForEach @(
        @{ Text = 'See https://example.com/a.'; Expected = 'See <https://example.com/a>.' }
        @{ Text = 'the docs (https://example.com/a)'; Expected = 'the docs (<https://example.com/a>)' }
        @{ Text = "e.g. 'https://example.com/api/'"; Expected = "e.g. '<https://example.com/api/>'" }
    ) {
        Format-HelpText $Text | Should -BeExactly $Expected
    }
}
