@{
    RootModule        = 'PowerShellUniversal.Component.Tour.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '72d40d17-c711-450c-a86e-c73a7cd12c63'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.Tour (docs: https://powershell-universal-components.eize.dev/tour/demo/): a machine portal that explains itself with a tour, a guided first order, hints and a checklist, all with invented data.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Tour'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDTourShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Tour', 'GuidedTour', 'Onboarding', 'Checklist', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/tour/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Tour.Demo/CHANGELOG.md'
        }
    }
}
