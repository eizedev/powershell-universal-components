#Requires -Version 7.4
# Pester tests for -Trend of New-UDEChart (PowerShellUniversal.Component.ECharts) outside PSU: the
# props, the validation of the trend style parameters and the warnings for ignored parameters.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    # the values the browser side's tests run through themes.js parseDash as well
    $script:dashValues = Get-Content -Raw (Join-Path $script:repo 'tests' 'js' 'trend-dash-values.json') | ConvertFrom-Json
}

Describe '-Trend' {
    It 'sends -Trend MovingAverage with -TrendWindow, and no window when none is given' {
        $c = New-UDEChart -Data @() -Type line -Trend MovingAverage -TrendWindow 7 -WarningVariable w -WarningAction SilentlyContinue
        $c.trend | Should -Be 'movingaverage'
        $c.trendWindow | Should -Be 7
        $w | Should -BeNullOrEmpty
        (New-UDEChart -Data @() -Trend MovingAverage).ContainsKey('trendWindow') | Should -BeFalse
    }
    It 'sends -TrendColor, -TrendWidth and -TrendDash, and refuses values the chart cannot draw' {
        $c = New-UDEChart -Data @() -Trend Linear -TrendColor '#E53935' -TrendWidth 2.5 -TrendDash '6 3'
        $c.trendColor | Should -Be '#E53935'
        $c.trendWidth | Should -Be 2.5
        $c.trendDash | Should -Be '6 3'
        (New-UDEChart -Data @() -Trend Linear -TrendDash dotted -TrendColor 'rgb(0, 128, 0)').trendDash | Should -Be 'dotted'
        { New-UDEChart -Data @() -Trend Linear -TrendWidth 0 } | Should -Throw '*-TrendWidth must be more than 0 and up to 20*'
        { New-UDEChart -Data @() -Trend Linear -TrendWidth 21 } | Should -Throw '*-TrendWidth must be more than 0 and up to 20*'
        { New-UDEChart -Data @() -Trend Linear -TrendDash zigzag } | Should -Throw '*-TrendDash zigzag*'
        { New-UDEChart -Data @() -Trend Linear -TrendColor 'url(x)' } | Should -Throw '*-TrendColor url(x)*'
    }
    It 'accepts the -TrendDash values the browser accepts, and only those' {
        foreach ($value in $script:dashValues.valid) {
            & $script:module { param($v) Test-UDEChartTrendStyle -Name TrendDash -Value $v } $value | Should -BeTrue -Because "'$value' is a dash"
        }
        foreach ($value in $script:dashValues.invalid) {
            { & $script:module { param($v) Test-UDEChartTrendStyle -Name TrendDash -Value $v } $value } | Should -Throw -Because "'$value' is no dash"
        }
    }
    It 'warns, never fails, for a trend parameter the chosen -Trend ignores' {
        $null = New-UDEChart -Data @() -Trend MovingAverage -Forecast 3 -TrendTarget 100 -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match '-Forecast is used by -Trend Linear only'
        "$w" | Should -Match '-TrendTarget is used by -Trend Linear only'
        $null = New-UDEChart -Data @() -Trend Linear -TrendWindow 3 -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match '-TrendWindow is used by -Trend MovingAverage only'
        $null = New-UDEChart -Data @() -Trend Linear -Forecast 3 -TrendTarget 100 -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
    }
    It 'warns about the trend style without -Trend or on a chart type without trend lines' {
        $null = New-UDEChart -Data @() -Type line -TrendColor gray -TrendWidth 2 -TrendDash dotted -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 3
        "$w" | Should -Match '-TrendWidth styles the lines of -Trend'
        $null = New-UDEChart -Data @() -Type pie -Trend Linear -TrendColor gray -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match '-TrendColor styles the lines of -Trend'
        $null = New-UDEChart -Data @() -Type bar -Trend Linear -TrendColor gray -TrendWidth 2 -TrendDash dotted -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
    }
}
