@{
    RootModule        = 'PowerShellUniversal.Component.EventCalendar.Demo.psm1'
    ModuleVersion     = '0.1.1'
    GUID              = '3c9f2b61-8d4e-4a7f-b5e2-6a1d0c7f9e34'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.EventCalendar (docs: https://powershell-universal-components.eize.dev/eventcalendar/demo/): operations with patch windows, changes and backups, a team calendar and room booking, all with generated data.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.EventCalendar'; ModuleVersion = '0.1.1' })
    FunctionsToExport = @('New-UDEventCalendarShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'EventCalendar', 'Calendar', 'Scheduler', 'Dashboard', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/eventcalendar/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.EventCalendar.Demo/CHANGELOG.md'
        }
    }
}
