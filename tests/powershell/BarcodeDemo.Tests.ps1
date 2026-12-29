#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Barcode.Demo outside PSU: its manifest, its build and the codes on
# its pages. The barcode module is the real one, the PSU commands the app uses are stubs.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Barcode.Demo'
}

Describe 'Barcode demo module' {
    It 'requires a barcode module that exists' {
        # read as data: Test-ModuleManifest would need the barcode module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.Barcode.Demo.psd1')
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Barcode' 'PowerShellUniversal.Component.Barcode.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.Barcode'
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
    }
    It 'is built with its pages' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Barcode.Demo' -OutputPath (Join-Path $TestDrive 'out')
        foreach ($file in Get-ChildItem -Path (Join-Path $script:demo 'Apps')) { Join-Path $built.FullName 'Apps' $file.Name | Should -Exist }
    }

    Context 'Pages' {
        BeforeAll {
            $script:barcode = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Barcode' 'PowerShellUniversal.Component.Barcode.psm1') -Force -PassThru
            & $script:barcode { $Script:AssetId = 'asset-under-test' }
            $script:stubs = 'New-UDApp', 'New-UDPage', 'New-UDTypography', 'New-UDGrid', 'New-UDTable', 'New-UDTableColumn', 'New-UDButton', 'New-UDPaper', 'New-UDStack', 'New-UDSelect', 'New-UDSelectOption', 'New-UDTextbox', 'New-UDDynamic', 'New-UDAlert'
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content, [switch]$DefaultHomePage) @{ Name = $Name; Url = $Url; Content = $Content; Home = $DefaultHomePage.IsPresent } }
            # each gives what is inside it
            foreach ($name in $script:stubs | Select-Object -Skip 2) {
                Set-Item -Path "function:global:$name" -Value { $at = $args.IndexOf('-Content'); if ($at -ge 0) { & $args[$at + 1] } }
            }
            function global:New-UDAlert { param($Severity, $Text) @{ severity = $Severity; text = $Text } }
            $module = Import-Module (Join-Path $script:demo 'PowerShellUniversal.Component.Barcode.Demo.psm1') -Force -PassThru
            $script:app = New-UDBarcodeShowcase
            Remove-Module $module
            # dot-sourced: the pages read the variables of Showcase.ps1 when PSU runs them
            $script:pages = . (Join-Path $script:demo 'Apps' 'Showcase.ps1')
            $script:shown = @{}
            foreach ($page in $script:pages.Pages) { $script:shown[$page.Url] = @(. $page.Content | Where-Object { $_ -is [hashtable] }) }
        }
        AfterAll {
            foreach ($name in $script:stubs) { Remove-Item -Path "function:global:$name" -ErrorAction Ignore }
            Remove-Module $script:barcode
        }

        It 'is the app the module function returns' {
            $script:app.Pages.Name | Should -Be 'Devices', 'Warehouse', 'All types', 'Try it'
            ($script:app.Pages | Where-Object Home).Name | Should -Be 'Devices'
        }
        It 'shows every type once on the page of all types' {
            $types = & { (Get-Content -LiteralPath (Join-Path $script:barcode.ModuleBase 'library.json') -Raw | ConvertFrom-Json).groups.parts.parameter -match '^-Type ' -replace '^-Type ' }
            $script:shown['/types'].codeType | Sort-Object | Should -Be ($types | Sort-Object)
        }
        It '<Page>: every code is accepted' -ForEach @(@{ Page = '/devices'; Count = 2 }, @{ Page = '/warehouse'; Count = 4 }, @{ Page = '/try'; Count = 1 }) {
            $script:shown[$Page].type | Should -Be (@('ud-barcode') * $Count)
        }
        It 'draws a label for each device' {
            foreach ($device in $devices) {
                (New-UDBarcode "https://example.com/devices/$($device.Name)" -ErrorCorrection High).codeType | Should -Be 'QRCode'
                (New-UDBarcode $device.Serial -Type Code128).value | Should -Be $device.Serial
            }
        }
    }
}
