@{
    RootModule        = 'PowerShellUniversal.Component.Media.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '97f5b886-e805-4c9c-8ad0-009c9de806c9'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.Media (docs: https://powershell-universal-components.eize.dev/media/demo/): key figures, carousels, galleries, before and after, and a video, all with drawings that come with the module.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Media'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDMediaShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Carousel', 'Gallery', 'Video', 'KPI', 'Dashboard', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/media/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Media.Demo/CHANGELOG.md'
        }
    }
}
