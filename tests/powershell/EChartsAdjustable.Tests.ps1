#Requires -Version 7.4
# Pester tests for the parameters of New-UDEChart (PowerShellUniversal.Component.ECharts) that make
# fixed values adjustable, outside PSU: -TotalColor, -NarrowWidth and -TinyWidth (#381).

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe '-TotalColor' {
    It 'sends -TotalColor for waterfall and warns about it elsewhere' {
        $rows = @([pscustomobject]@{ Step = 'Revenue'; Amount = 100 })
        $c = New-UDEChart -Data $rows -Type waterfall -X Step -Y Amount -TotalColor '#607d8b' -WarningVariable w -WarningAction SilentlyContinue
        $c.totalColor | Should -Be '#607d8b'
        $w | Should -BeNullOrEmpty
        $null = New-UDEChart -Data $rows -Type bar -X Step -Y Amount -TotalColor '#607d8b' -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match 'TotalColor is used by -Type waterfall only'
    }
}

Describe '-NarrowWidth and -TinyWidth' {
    It 'sends the breakpoints given, 0 included, and nothing otherwise' {
        $c = New-UDEChart -Data @() -NarrowWidth 700 -TinyWidth 0
        $c.narrowWidth | Should -Be 700
        $c.tinyWidth | Should -Be 0
        $plain = New-UDEChart -Data @()
        $plain.ContainsKey('narrowWidth') | Should -BeFalse
        $plain.ContainsKey('tinyWidth') | Should -BeFalse
    }
    It 'refuses a negative width or one above 10000 px' {
        { New-UDEChart -Data @() -NarrowWidth -1 } | Should -Throw
        { New-UDEChart -Data @() -TinyWidth 10001 } | Should -Throw
    }
}
