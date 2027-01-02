@{
    RootModule        = 'PowerShellUniversal.Component.CommandPalette.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '5250bac5-addc-438b-90db-73338dcaebcf'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2027 eizedev. MIT License.'
    Description       = 'CommandPalette component for PowerShell Universal (docs: https://powershell-universal-components.eize.dev/commandpalette/): A command palette for PowerShell Universal apps: find pages, run actions and search on the server with one shortcut.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('Hide-UDCommandPalette', 'Invoke-UDCommandPaletteRequest', 'New-UDCommandItem', 'New-UDCommandPalette', 'New-UDCommandSource', 'Out-UDCommandData', 'Show-UDCommandPalette')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'CommandPalette')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/commandpalette/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.CommandPalette/CHANGELOG.md'
        }
    }
}
