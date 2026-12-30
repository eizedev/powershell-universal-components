@{
    RootModule        = 'PowerShellUniversal.Component.Gantt.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = 'ae0ff52d-c388-4f0f-ac8f-fe659d4e17b2'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'A Gantt chart and roadmap for PowerShell Universal apps (docs: https://powershell-universal-components.eize.dev/gantt/): tasks, milestones and dependencies from SQL, REST or PowerShell, with a detail panel, search, export and editing that reports to PowerShell.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('ConvertTo-UDGanttData', 'New-UDGantt', 'Set-UDGanttData')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Gantt', 'Roadmap', 'Timeline', 'Project', 'Planning', 'Dashboard')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/gantt/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Gantt/CHANGELOG.md'
        }
    }
}
