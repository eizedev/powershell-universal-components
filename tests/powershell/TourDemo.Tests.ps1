#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Tour.Demo outside PSU: its manifest, its build and what its
# tours point at. The tour module is the real one, the PSU commands the app uses are stubs.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Tour.Demo'
    $script:manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.Tour.Demo.psd1')
}

Describe 'Tour demo module' {
    It 'requires a tour module that exists' {
        # read as data: Test-ModuleManifest would need the tour module installed (RequiredModules)
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Tour' 'PowerShellUniversal.Component.Tour.psd1')
        $required = $script:manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.Tour'
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
    }
    It 'is built with its pages and links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Tour.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.Tour\.Demo/Apps/Showcase\.ps1\)'
        foreach ($file in Get-ChildItem -Path (Join-Path $script:demo 'Apps')) { Join-Path $built.FullName 'Apps' $file.Name | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            $script:tour = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Tour' 'PowerShellUniversal.Component.Tour.psm1') -Force -PassThru
            $script:stubs = @(
                'New-UDApp', 'New-UDPage', 'New-UDElement', 'New-UDTable', 'New-UDCard', 'New-UDExpansionPanelGroup', 'New-UDExpansionPanel', 'New-UDSyntaxHighlighter',
                'New-UDTypography', 'New-UDButton', 'New-UDTableColumn', 'New-UDSelect', 'New-UDTextbox', 'New-UDSwitch', 'New-UDLink', 'New-UDChip'
            )
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content, [switch]$DefaultHomePage) @{ Name = $Name; Url = $Url; Content = $Content; Home = $DefaultHomePage.IsPresent } }
            # each gives its id and what is inside it
            foreach ($name in $script:stubs | Select-Object -Skip 2) {
                Set-Item -Path "function:global:$name" -Value {
                    $named = @{}
                    for ($i = 0; $i -lt $args.Count; $i++) { if ("$($args[$i])" -match '^-(\w+):?$') { $named[$Matches[1]] = $args[$i + 1] } }
                    if ($named.Id) { @{ id = $named.Id } }
                    if ($named.Id -and $named.OnClick) { $script:clicks[$named.Id] = $named.OnClick }
                    if ($named.Code) { @{ code = $named.Code } }
                    foreach ($inside in 'Content', 'Children') { if ($named[$inside] -is [scriptblock]) { & $named[$inside] } }
                }
            }
            $script:clicks = @{}
            function global:Get-UDElement { @{ value = $script:value } }
            function global:New-UDAlert { param($Severity, $Text) @{ severity = $Severity; text = $Text } }
            function global:Set-UDElement { param($Content) & $Content }
            # dot-sourced: the pages read the variables of Showcase.ps1 when PSU runs them
            $script:app = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:shown = @{}
            foreach ($page in $script:app.Pages) { $script:shown[$page.Url] = @(. $page.Content | Where-Object { $_ -is [hashtable] }) }
        }
        AfterAll {
            foreach ($name in $script:stubs + 'Get-UDElement', 'New-UDAlert', 'Set-UDElement') { Remove-Item -Path "function:global:$name" -ErrorAction Ignore }
            Remove-Module $script:tour
        }

        It 'is the app the module function returns' {
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Tour.Demo.psm1') -Force -PassThru
            try { (New-UDTourShowcase).Pages.Name | Should -Be 'Machines', 'Order', 'Building blocks' } finally { Remove-Module $module }
        }
        It 'has the tours and the checklist on every page' {
            foreach ($page in '/machines', '/order', '/blocks') { $script:shown[$page].id | Should -Contain 'welcome'; $script:shown[$page].id | Should -Contain 'firstOrder'; $script:shown[$page].id | Should -Contain 'firstSteps' }
        }
        It 'points only at components that are on the page of the step' {
            # drawn later: a cell of the table, the result of the order, the field in the modal
            $later = 'state-srv-web02', 'reason'
            $found = foreach ($page in $script:shown.Keys) {
                foreach ($step in $script:shown[$page].steps + $script:shown[$page].hints | Where-Object { $_.element -and $_.element -notin $later }) {
                    $on = $step.page ? $step.page : $page
                    $script:shown[$on].id | Should -Contain $step.element -Because "$on has $($step.element)"
                    $step.element
                }
            }
            $found.Count | Should -BeGreaterThan 10
        }
        It 'orders only a name that is right, whatever the browser sends' {
            $click = @($script:clicks.sendOrder)[-1]
            $click | Should -Not -BeNullOrEmpty
            foreach ($case in @{ Value = 'srv-new01'; Is = 'success' }, @{ Value = "abc`n"; Is = 'error' }, @{ Value = @('srv-new01', '<b>'); Is = 'error' }, @{ Value = $null; Is = 'error' }) {
                $script:value = $case.Value
                (& $click).severity | Should -Be $case.Is -Because "$($case.Value)"
            }
        }
        It 'takes only a name that is right and free in the tour, whatever the browser sends' {
            # the step holds only the id of its script, so the script comes from the source
            $guide = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $script:demo 'Apps' 'Guide.ps1'), [ref]$null, [ref]$null)
            $check = $guide.Find({ $args[0] -is [System.Management.Automation.Language.ScriptBlockExpressionAst] -and $args[0].Parent.CommandElements[$args[0].Parent.CommandElements.IndexOf($args[0]) - 1].ParameterName -eq 'OnCheck' }, $true).ScriptBlock.GetScriptBlock()
            foreach ($case in @{ Value = 'srv-new01'; Says = $null }, @{ Value = 'srv-web01'; Says = '*is taken*' }, @{ Value = "abc`n"; Says = 'Please*' }, @{ Value = @('srv-new01', 'srv-new02'); Says = 'Please*' }, @{ Value = $null; Says = 'Please*' }) {
                $answer = $check.InvokeWithContext($null, [psvariable]::new('EventData', @{ value = $case.Value }))
                if ($case.Says) { $answer | Should -BeLike $case.Says } else { $answer | Should -BeNullOrEmpty }
            }
        }
        It 'shows the code of every example' {
            foreach ($page in $script:shown.Keys) {
                $codes = @($script:shown[$page] | Where-Object { $_.ContainsKey('code') })
                $codes | Should -Not -BeNullOrEmpty
                foreach ($code in $codes) { $code.code | Should -Match 'New-UD|Reset-UDTour' }
            }
        }
        It 'checklist: each item starts a tour that is there, or opens a page' {
            $list = $script:shown['/machines'] | Where-Object type -EQ 'ud-checklist'
            foreach ($item in $list.items) {
                if ($item.tour) { $script:shown['/machines'].id | Should -Contain $item.tour } else { $script:shown.Keys | Should -Contain $item.href }
            }
        }
    }
}
