@{
    RootModule        = 'PowerShellUniversal.Component.Sample.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '00000000-0000-0000-0000-000000000001'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Sample component for PowerShell Universal (docs: https://powershell-universal-components.eize.dev/sample/): ONE_SENTENCE'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('New-UDSample', 'Set-UDSampleData')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Sample')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/sample/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Sample/CHANGELOG.md'
        }
    }
}
