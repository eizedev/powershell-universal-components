#Requires -Version 7.4
# Pester tests for the props of New-UDPivotReport that set how the report looks
# (Get-UDPivotDisplayProp): the app's own loading indicator (#482).

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe 'New-UDPivotReport -LoadingIndicator' {
    It 'sends the components its script block returns, run where the report is called' {
        $label = 'Loading tickets'
        $c = New-UDPivotReport -Data @() -LoadingIndicator { @{ type = 'mu-progress'; id = 'spin'; circular = $true }; @{ type = 'mu-typography'; text = $label } }
        $c.loadingIndicator.Count | Should -Be 2
        $c.loadingIndicator[0].type | Should -Be 'mu-progress'
        $c.loadingIndicator[1].text | Should -Be 'Loading tickets'
    }

    It 'sends an empty list for an empty block, and nothing without the parameter' {
        $none = New-UDPivotReport -Data @() -LoadingIndicator {}
        $none.ContainsKey('loadingIndicator') | Should -BeTrue
        $none.loadingIndicator.Count | Should -Be 0
        (New-UDPivotReport -Data @()).ContainsKey('loadingIndicator') | Should -BeFalse
    }
}
