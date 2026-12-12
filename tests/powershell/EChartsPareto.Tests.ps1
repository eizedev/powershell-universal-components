#Requires -Version 7.4
# Pester tests for -Type pareto of PowerShellUniversal.Component.ECharts outside PSU: what New-UDEChart
# sends and when it warns. The chart itself is tested in tests/js/echarts-pareto.test.js.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe '-Type pareto' {
    BeforeAll {
        $script:causes = @([pscustomobject]@{ Cause = 'Network'; Tickets = 48; Hours = 3 }, [pscustomobject]@{ Cause = 'Disk'; Tickets = 9; Hours = 1 })
    }
    It 'sends -ParetoThreshold as given and nothing without it (the browser side defaults to 80)' {
        (New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets -ParetoThreshold 70).paretoThreshold | Should -Be 70
        (New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets).ContainsKey('paretoThreshold') | Should -BeFalse
    }
    It 'takes a threshold from 1 to 99 only' {
        { New-UDEChart -Data $causes -Type pareto -ParetoThreshold 0 } | Should -Throw '*ParetoThreshold*'
        { New-UDEChart -Data $causes -Type pareto -ParetoThreshold 100 } | Should -Throw '*ParetoThreshold*'
        { New-UDEChart -Data $causes -Type pareto -ParetoThreshold 1 } | Should -Not -Throw
        { New-UDEChart -Data $causes -Type pareto -ParetoThreshold 99 } | Should -Not -Throw
    }
    It 'warns about -ParetoThreshold on other types and about the parameters pareto does not apply' {
        $null = New-UDEChart -Data $causes -Type bar -X Cause -ParetoThreshold 70 -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*-ParetoThreshold is used by -Type pareto only*'
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -Stacked -SecondaryY Tickets -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 2
        "$w" | Should -BeLike '*-Type pareto ignores -S*'
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets -Smooth -LogScale -MarkPoint max -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 3
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets, Hours -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*first -Y column (Tickets) only*'
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -GroupBy Cause -Horizontal -SecondaryTitle Share -ParetoThreshold 70 -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
    }
    It 'takes a bound $null and an explicit -Switch:$false as not given' {
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets -Stacked:$false -Smooth:$false -MarkPoint $null -Thresholds $null -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
        $null = New-UDEChart -Data $causes -Type bar -X Cause -Rose:$false -Source $null -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets -Stacked -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*-Type pareto ignores -Stacked.*'
    }
    It 'lists in the help exactly the parameters it warns about' {
        $help = Get-Content -Raw -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'Public' 'New-UDEChart.ps1')
        $text = [regex]::Match($help, '(?s)- pareto:.*?counted on the chart\.(.*?)do not apply').Groups[1].Value
        # "a second -Y column" has a warning of its own (the first -Y column only)
        $listed = @([regex]::Matches($text, '-(\w+)') | ForEach-Object { $_.Groups[1].Value } | Where-Object { $_ -ne 'Y' }) | Sort-Object
        $listed.Count | Should -BeGreaterThan 10
        # every parameter of New-UDEChart at once: the warnings name the ones pareto does not apply
        $bound = @{}
        (Get-Command New-UDEChart).Parameters.Keys | ForEach-Object { $bound[$_] = $true }
        $warned = InModuleScope PowerShellUniversal.Component.ECharts -Parameters @{ Bound = $bound } {
            Write-UDEChartTypeWarning -Bound $Bound -Type pareto -WarningVariable w -WarningAction SilentlyContinue
            $w
        }
        $ignored = @($warned | ForEach-Object { if ("$_" -match 'ignores -(\w+)\.$') { $Matches[1] } }) | Sort-Object
        $ignored | Should -Be $listed
    }
}

Describe '-ParetoStyle' {
    It 'sends the valid values under the keys the browser reads, in any case' {
        $props = New-UDEChart -Data $causes -Type pareto -X Cause -Y Tickets -ParetoStyle @{ linecolor = '#2e7d32'; LineDash = 6, 3; DimOpacity = 0.3 }
        $props.paretoStyle.lineColor | Should -Be '#2e7d32'
        $props.paretoStyle.lineDash | Should -Be '6 3'
        $props.paretoStyle.dimOpacity | Should -Be 0.3
    }
    It 'warns about an unknown key and an invalid value and leaves them out' {
        $props = New-UDEChart -Data $causes -Type pareto -X Cause -ParetoStyle @{ Colour = 'red'; LineWidth = '30px' } -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 2
        "$w" | Should -BeLike '*no key Colour; the keys are LineColor*'
        "$w" | Should -BeLike "*LineWidth = '30px' is not valid*"
        $props.paretoStyle.Count | Should -Be 0
    }
    It 'treats -ParetoStyle $null as not given' {
        $c = New-UDEChart -Data @() -Type bar -ParetoStyle $null -WarningVariable w -WarningAction SilentlyContinue
        $c.ContainsKey('paretoStyle') | Should -BeFalse
        $w | Should -BeNullOrEmpty
    }
    It 'names the rule of an invalid value' {
        $null = New-UDEChart -Data $causes -Type pareto -X Cause -ParetoStyle @{ DimOpacity = 2 } -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike "*-ParetoStyle DimOpacity = '2' is not valid: a number from 0 to 1*"
    }
    It 'warns on other chart types' {
        $null = New-UDEChart -Data $causes -Type bar -X Cause -ParetoStyle @{ LineColor = 'red' } -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*-ParetoStyle is used by -Type pareto only*'
    }
}
