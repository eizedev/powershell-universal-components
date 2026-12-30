@{
    RootModule        = 'PowerShellUniversal.Component.Gantt.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = 'b1f0c7a4-52d9-4c3e-9a68-7e2d41f6c805'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.Gantt (docs: https://powershell-universal-components.eize.dev/gantt/demo/): a change in days, a server migration to edit, a rollout in rings and a roadmap, all with generated data.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Gantt'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDGanttShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Gantt', 'Roadmap', 'Project', 'Dashboard', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/gantt/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Gantt.Demo/CHANGELOG.md'
        }
    }
}
