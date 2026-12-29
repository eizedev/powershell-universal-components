#Requires -Version 7.4
# The demo apps have English texts, so their components do too, whatever the reader's browser speaks: every call of
# a command with -Locale sets it to English. A default at the top of an app's script, as the module standard shows it,
# does not work here: the code of a demo app belongs to its module.

BeforeDiscovery {
    $modules = Join-Path $PSScriptRoot '..' '..' 'modules'
    $script:demos = Get-ChildItem -LiteralPath $modules -Directory -Filter '*.Demo' | ForEach-Object { @{ Name = $_.Name; Folder = $_.FullName } }
}

BeforeAll {
    function Get-Ast([string]$Path) { [System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$null, [ref]$null) }

    <# The calls in a syntax tree that leave the language to the browser. A splatted hashtable of the file may hold it. #>
    function Find-CallWithoutLocale($Ast, [string[]]$Command) {
        $inTable = $Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.HashtableAst] }, $true).KeyValuePairs.Item1.Extent.Text -contains 'Locale'
        $Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] }, $true) | Where-Object {
            $_.GetCommandName() -in $Command -and
            -not ($_.CommandElements | Where-Object { $_.ParameterName -eq 'Locale' -or ($inTable -and $_.Splatted) })
        }
    }

    <# The calls that fix a language other than English. One the reader chooses, in a variable, is fine. #>
    function Find-OtherLanguage($Ast, [string[]]$Command) {
        $Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] }, $true) | Where-Object {
            $_.GetCommandName() -in $Command -and $_.Extent.Text -match "\s-Locale\s+'?(?!en\b)[a-z]{2}\b"
        }
    }

    $sources = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot '..' '..' 'modules') -Directory | Where-Object Name -NotLike '*.Demo' |
        ForEach-Object { Get-ChildItem -Path (Join-Path $_.FullName '*') -Filter '*.psm1' -File; if (Test-Path (Join-Path $_.FullName 'Public')) { Get-ChildItem -LiteralPath (Join-Path $_.FullName 'Public') -Filter '*.ps1' -File } }
    $script:withLocale = foreach ($source in $sources) {
        (Get-Ast $source.FullName).FindAll({ $args[0] -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true) |
            Where-Object { $_.Name -like 'New-UD*' -and $_.Body.ParamBlock.Parameters.Name.VariablePath.UserPath -contains 'Locale' } | ForEach-Object Name
    }
}

Describe 'The language of the demo apps' {
    It 'finds the commands with -Locale, and a call without it' {
        $script:withLocale | Should -Contain 'New-UDGantt'
        $code = { New-UDGantt -Tasks 1; New-UDGantt -Locale en-GB; New-UDGantt @more; New-UDButton }
        @(Find-CallWithoutLocale $code.Ast $script:withLocale).Count | Should -Be 2
        $code = { $more = @{ Locale = 'en-GB' }; New-UDGantt @more }
        @(Find-CallWithoutLocale $code.Ast $script:withLocale).Count | Should -Be 0
    }

    It 'finds a component in another language' {
        $code = { New-UDGantt -Locale de-DE; New-UDGantt -Locale en-GB; New-UDGantt -Locale $chosen }
        Find-OtherLanguage $code.Ast $script:withLocale | ForEach-Object { $_.Extent.Text } | Should -Be 'New-UDGantt -Locale de-DE'
    }

    It '<Name> shows every component in English' -ForEach $script:demos {
        $found = Get-ChildItem -LiteralPath $Folder -Recurse -File | Where-Object Extension -In '.ps1', '.psm1' | ForEach-Object {
            $file = $_
            $ast = Get-Ast $file.FullName
            @(Find-CallWithoutLocale $ast $script:withLocale) + @(Find-OtherLanguage $ast $script:withLocale) | Where-Object { $_ } | ForEach-Object { '{0}:{1} {2}' -f $file.Name, $_.Extent.StartLineNumber, $_.GetCommandName() }
        }
        $found | Should -BeNullOrEmpty -Because 'the texts around the component are English: add -Locale en-GB'
    }
}
