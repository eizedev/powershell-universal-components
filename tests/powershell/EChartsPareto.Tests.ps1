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
}
