@{
    RootModule        = 'PowerShellUniversal.Component.CommandPalette.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '797d5e8b-8ae3-431f-85f4-084d3a078249'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2027 eizedev. MIT License.'
    Description       = 'Showcase app for the CommandPalette component (docs: https://powershell-universal-components.eize.dev/commandpalette/demo/): what PowerShellUniversal.Component.CommandPalette can do, page by page.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.CommandPalette'; ModuleVersion = '0.1.0' }, @{ ModuleName = 'PowerShellUniversal.Component.Tour'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDCommandPaletteShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'CommandPalette', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/commandpalette/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.CommandPalette.Demo/CHANGELOG.md'
        }
    }
}
