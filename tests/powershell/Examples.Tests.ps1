#Requires -Version 7.4
# Pester tests for the example apps in examples/: they run after a copy and paste, so every command and
# parameter in them has to exist, also after a module changed. PSU is not running here: its own commands
# are only known by name.

BeforeDiscovery {
    $script:apps = @(Get-ChildItem -Path (Join-Path $PSScriptRoot '..' '..' 'examples' '*.ps1') | ForEach-Object { @{ Name = $_.Name; Path = $_.FullName } })
}

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:prefix = 'PowerShellUniversal.Component.'
    foreach ($folder in Get-ChildItem -Path (Join-Path $script:repo 'modules') -Directory -Exclude '*.Demo') {
        $module = Import-Module (Join-Path $folder.FullName "$($folder.Name).psm1") -Force -ErrorAction Stop -PassThru
        & $module { $Script:AssetId = 'asset-under-test' }
    }
    # a command of ours that was renamed or removed is in neither list
    $script:psu = @(
        'Hide-UDModal', 'Invoke-UDRedirect', 'New-UDAlert', 'New-UDApp', 'New-UDButton', 'New-UDCard', 'New-UDChip', 'New-UDContainer', 'New-UDDynamic'
        'New-UDElement', 'New-UDForm', 'New-UDGrid', 'New-UDIcon', 'New-UDLink', 'New-UDPage', 'New-UDSelect', 'New-UDSelectOption', 'New-UDStack', 'New-UDTable'
        'New-UDTableColumn', 'New-UDTextbox', 'New-UDTypography', 'Set-UDClipboard', 'Set-UDElement', 'Set-UDTheme', 'Show-UDModal', 'Show-UDToast', 'Sync-UDElement'
    )

    function Get-ExampleCommand([string]$Path) {
        $errors = $null
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$null, [ref]$errors)
        if ($errors) { throw "$Path does not parse: $($errors[0].Message)" }
        foreach ($call in $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.CommandAst] }, $true)) {
            $name = $call.GetCommandName()
            if ($name -like '*-UD*') { [pscustomobject]@{ Name = $name; Call = $call; Command = Get-Command -Name $name -Module "$script:prefix*" -ErrorAction Ignore } }
        }
    }
}

Describe 'The example app <Name>' -ForEach $script:apps {
    BeforeAll {
        $script:calls = @(Get-ExampleCommand $Path)
    }

    It 'uses only commands that exist' {
        $unknown = @($script:calls | Where-Object { -not $_.Command -and $_.Name -notin $script:psu })
        $unknown.Name | Should -BeNullOrEmpty -Because 'each is a command of a module here, or of PSU and then in the list of this test'
    }

    It 'uses only parameters and fixed values the commands of the modules have' {
        $wrong = foreach ($call in $script:calls | Where-Object Command) {
            $elements = @($call.Call.CommandElements)
            for ($i = 1; $i -lt $elements.Count; $i++) {
                if ($elements[$i] -isnot [System.Management.Automation.Language.CommandParameterAst]) { continue }
                $parameter = $call.Command.Parameters[$elements[$i].ParameterName]
                if (-not $parameter) { "$($call.Name) -$($elements[$i].ParameterName)"; continue }
                $allowed = @($parameter.Attributes | Where-Object { $_ -is [System.Management.Automation.ValidateSetAttribute] } | ForEach-Object ValidValues)
                $value = if ($i + 1 -lt $elements.Count) { $elements[$i + 1] }
                $given = if ($value -is [System.Management.Automation.Language.ArrayLiteralAst]) { $value.Elements } else { $value }
                foreach ($text in $given | Where-Object { $allowed -and $_ -is [System.Management.Automation.Language.StringConstantExpressionAst] }) {
                    if ($text.Value -notin $allowed) { "$($call.Name) -$($parameter.Name) $($text.Value)" }
                }
            }
        }
        $wrong | Should -BeNullOrEmpty
    }

    It 'names at the top the modules it needs' {
        $named = @(Get-Content -LiteralPath $Path | Where-Object { $_ -like "# - $script:prefix*" } | ForEach-Object { $_.Substring("# - $script:prefix".Length) })
        $used = @($script:calls.Command | Where-Object { $_ } | ForEach-Object { $_.ModuleName.Substring($script:prefix.Length) } | Sort-Object -Unique)
        $named | Should -Be $used
        $row = Get-Content -LiteralPath (Join-Path $script:repo 'examples/README.md') | Where-Object { $_ -like "| ``[$Name``]*" }
        $row | Should -BeLike "* | $($used -join ', ') | *" -Because 'the list of the examples names the same modules'
    }

    It 'draws its pages: each command accepts the values it gets' {
        # PSU's commands only run their content here. What runs after a click is checked by the tests above alone:
        # they know the values of a ValidateSet, but not those a command or the browser checks (a barcode type, a format).
        foreach ($command in $script:psu) {
            Set-Item -Path "function:$command" -Value {
                for ($i = 0; $i -lt $args.Count - 1; $i++) { if ($args[$i] -eq '-Content' -and $args[$i + 1] -is [scriptblock]) { & $args[$i + 1] } }
            }
        }
        # the file in the repository instead of its address on GitHub, which has it only after a merge
        if ((Get-Content -LiteralPath $Path -Raw) -match "/HEAD/(?<file>examples/data/[^']+)'") {
            $text = Get-Content -LiteralPath (Join-Path $script:repo $Matches.file) -Raw
            Mock Invoke-RestMethod { $text }.GetNewClosure()
        }
        # a module may only warn about a value it does not know
        & $Path 3>&1 | Where-Object { $_ -is [System.Management.Automation.WarningRecord] } | Should -BeNullOrEmpty
    }

    It 'keeps no script block in a variable, which readers at the same time would share' {
        # the reason is in ModuleFiles.Tests.ps1, which checks the showcase apps
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$null, [ref]$null)
        $kept = $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.AssignmentStatementAst] -and $args[0].Right -is [System.Management.Automation.Language.CommandExpressionAst] -and $args[0].Right.Expression -is [System.Management.Automation.Language.ScriptBlockExpressionAst] }, $true)
        @($kept).Extent.Text | Should -BeNullOrEmpty
    }

    It 'stands in the list of the examples and in the README' {
        Get-Content -LiteralPath (Join-Path $script:repo 'examples/README.md') -Raw | Should -Match "\]\($([regex]::Escape($Name))\)"
        Get-Content -LiteralPath (Join-Path $script:repo 'README.md') -Raw | Should -Match "[(`"]examples/$([regex]::Escape($Name))[)`"]"
    }
}
