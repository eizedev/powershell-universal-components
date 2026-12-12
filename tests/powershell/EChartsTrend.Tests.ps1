#Requires -Version 7.4
# Pester tests for -Trend of New-UDEChart (PowerShellUniversal.Component.ECharts) outside PSU: the
# props, the checks of -TrendStyle and the warnings for ignored parameters.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    # the values the browser side's tests run through themes.js STYLE_PARSERS as well
    $script:styleValues = Get-Content -Raw (Join-Path $script:repo 'tests' 'fixtures' 'style-values.json') | ConvertFrom-Json
}

Describe '-Trend' {
    It 'sends -Trend MovingAverage with -TrendWindow, and no window when none is given' {
        $c = New-UDEChart -Data @() -Type line -Trend MovingAverage -TrendWindow 7 -WarningVariable w -WarningAction SilentlyContinue
        $c.trend | Should -Be 'movingaverage'
        $c.trendWindow | Should -Be 7
        $w | Should -BeNullOrEmpty
        (New-UDEChart -Data @() -Trend MovingAverage).ContainsKey('trendWindow') | Should -BeFalse
    }
    It 'sends -TrendStyle with its keys in camelCase, in any case of the key' {
        $c = New-UDEChart -Data @() -Trend Linear -TrendStyle @{ COLOR = '#E53935'; width = 2.5; Dash = '6 3' } -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
        ($c.trendStyle.Keys | Sort-Object) -join ',' | Should -BeExactly 'color,dash,width'
        $c.trendStyle.color | Should -BeExactly '#E53935'
        $c.trendStyle.width | Should -Be 2.5
        $c.trendStyle.dash | Should -Be '6 3'
        (New-UDEChart -Data @() -Trend Linear -TrendStyle @{ Width = '0.2rem'; Dash = @(6, 3) }).trendStyle.dash | Should -Be '6 3'
    }
    It 'leaves out an unknown key or an invalid value with a warning, and never fails' {
        $c = New-UDEChart -Data @() -Trend Linear -TrendStyle @{ Color = 'url(x)'; Width = 21; Dash = 'zigzag'; Opacity = 0.5 } -WarningVariable w -WarningAction SilentlyContinue
        $c.trendStyle.Count | Should -Be 0
        $w.Count | Should -Be 4
        "$w" | Should -Match "-TrendStyle has no key Opacity; the keys are Color, Width, Dash"
        "$w" | Should -Match "-TrendStyle Width = '21' is not valid: more than 0 and up to 20 px, or rem/em"
        "$w" | Should -Match "-TrendStyle Color = 'url\(x\)' is not valid"
    }
    It 'accepts the style values the browser accepts, and only those' {
        foreach ($case in $script:styleValues) {
            $out = & $script:module { param($c) ConvertTo-UDEChartStyle -Group $c.group -Style @{ $c.key = $c.value } -WarningAction SilentlyContinue } $case
            $name = $case.key.Substring(0, 1).ToLowerInvariant() + $case.key.Substring(1)
            $out.ContainsKey($name) | Should -Be $case.valid -Because "$($case.group) $($case.key) '$($case.value)'"
        }
    }
    It 'leaves rem and em above 20 px to the browser, which knows the root font size' {
        # not in tests/fixtures/style-values.json: PowerShell accepts '2rem', the browser drops it at a 16 px root
        (& $script:module { ConvertTo-UDEChartStyle -Group trend -Style @{ Width = '2rem' } -WarningVariable w -WarningAction SilentlyContinue; $w | Should -BeNullOrEmpty }).width | Should -Be '2rem'
    }
    It 'treats -TrendStyle $null as not given' {
        $c = New-UDEChart -Data @() -Type pie -TrendStyle $null -WarningVariable w -WarningAction SilentlyContinue
        $c.ContainsKey('trendStyle') | Should -BeFalse
        $w | Should -BeNullOrEmpty
    }
    It 'reads a width the same in a culture with a decimal comma' {
        $culture = [cultureinfo]::CurrentCulture
        try {
            [cultureinfo]::CurrentCulture = 'de-DE'
            (& $script:module { ConvertTo-UDEChartStyle -Group trend -Style @{ Width = 2.5 } }).width | Should -Be 2.5
        }
        finally { [cultureinfo]::CurrentCulture = $culture }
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
        $null = New-UDEChart -Data @() -Type line -TrendStyle @{ Color = 'gray'; Width = 2 } -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 1
        "$w" | Should -Match '-TrendStyle styles the lines of -Trend'
        $null = New-UDEChart -Data @() -Type pie -Trend Linear -TrendStyle @{ Color = 'gray' } -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match '-TrendStyle styles the lines of -Trend'
        $null = New-UDEChart -Data @() -Type bar -Trend Linear -TrendStyle @{ Color = 'gray'; Width = 2; Dash = 'dotted' } -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
    }
}
