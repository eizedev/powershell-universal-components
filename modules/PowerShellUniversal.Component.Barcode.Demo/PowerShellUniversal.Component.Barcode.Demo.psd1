@{
    RootModule        = 'PowerShellUniversal.Component.Barcode.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '8afbd05c-1721-414f-b90a-dbddc20437cf'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for the Barcode component (docs: https://powershell-universal-components.eize.dev/barcode/demo/): what PowerShellUniversal.Component.Barcode can do, page by page.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Barcode'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDBarcodeShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Barcode', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/barcode/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Barcode.Demo/CHANGELOG.md'
        }
    }
}
