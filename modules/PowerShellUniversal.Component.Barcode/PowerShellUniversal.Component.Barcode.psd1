@{
    RootModule        = 'PowerShellUniversal.Component.Barcode.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '479657a5-e51a-4918-82f8-1be57542f93b'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Barcode component for PowerShell Universal (docs: https://powershell-universal-components.eize.dev/barcode/): QR codes and barcodes for PowerShell Universal apps.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('New-UDBarcode', 'Set-UDBarcodeData')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Barcode')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/barcode/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Barcode/CHANGELOG.md'
        }
    }
}
