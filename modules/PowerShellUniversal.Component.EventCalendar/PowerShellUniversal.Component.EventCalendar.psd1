@{
    RootModule        = 'PowerShellUniversal.Component.EventCalendar.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '7d1e4a2c-5b3f-4e8a-9c61-0f2b8d4e6a17'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'A planning calendar for PowerShell Universal apps (docs: https://powershell-universal-components.eize.dev/eventcalendar/): EventCalendar''s resource timeline, week, month and list views, a detail panel per event, search, type filter, JSON, CSV, XLSX and ICS export, editing that reports to PowerShell, light and dark theme, fed straight from SQL DataTables, REST results and PowerShell objects.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('ConvertTo-UDEventCalendarData', 'New-UDEventCalendar', 'New-UDEventCalendarHistory', 'New-UDEventCalendarLink', 'New-UDEventCalendarTable', 'Set-UDEventCalendarData')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Calendar', 'Scheduler', 'Timeline', 'EventCalendar', 'Dashboard')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/eventcalendar/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.EventCalendar/CHANGELOG.md'
        }
    }
}
