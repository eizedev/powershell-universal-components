#Requires -Version 7.4
# Pester tests for -ColorScale and -ColorScaleMidpoint of New-UDEChart (PowerShellUniversal.Component.ECharts)
# outside PSU: the props and the warnings for ignored parameters.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe '-ColorScale' {
    It 'sends the colour scale and its midpoint, also 0, to a heatmap' {
        $rows = @([pscustomobject]@{ Month = 'Jan'; Region = 'North'; Degrees = -4 })
        $chart = New-UDEChart -Data $rows -Type heatmap -X Month -Y Region -Value Degrees -ColorScale BlueRed -ColorScaleMidpoint 0 -WarningVariable w -WarningAction SilentlyContinue
        $chart.colorScale | Should -Be 'bluered'
        $chart.colorScaleMidpoint | Should -Be 0
        $w | Should -BeNullOrEmpty
        (New-UDEChart -Data $rows -Type heatmap -X Month -Y Region -Value Degrees).Keys | Should -Not -Contain 'colorScaleMidpoint'
    }
    It 'warns about a colour scale elsewhere, and about a midpoint for the scale without a middle' {
        $rows = @([pscustomobject]@{ Month = 'Jan'; Degrees = -4 })
        $null = New-UDEChart -Data $rows -Type bar -X Month -Y Degrees -ColorScaleMidpoint 0 -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match 'ColorScaleMidpoint is used by -Type heatmap, calendar only'
        $null = New-UDEChart -Data $rows -Type calendar -X Month -Y Degrees -ColorScale Blue -ColorScaleMidpoint 0 -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match 'Blue has no middle colour'
        $null = New-UDEChart -Data $rows -Type calendar -X Month -Y Degrees -ColorScaleMidpoint ([double]::NaN) -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match 'NaN is not a finite number'
    }
}
