@{
    RootModule        = 'PowerShellUniversal.Component.Tour.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '65c50d91-1585-4d65-8063-a3e780a37f4a'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Guided tours for PowerShell Universal apps (docs: https://powershell-universal-components.eize.dev/tour/): steps that explain the page or wait until the reader did them, highlights, hints and a checklist of first steps.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('Hide-UDHighlight', 'New-UDChecklist', 'New-UDChecklistItem', 'New-UDHighlight', 'New-UDHint', 'New-UDHintGroup', 'New-UDTour', 'New-UDTourStep', 'Reset-UDTour', 'Set-UDChecklist', 'Set-UDHintGroup', 'Show-UDHighlight', 'Show-UDTourMessage', 'Start-UDTour', 'Step-UDTour', 'Stop-UDTour')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Tour', 'GuidedTour', 'Onboarding', 'Walkthrough', 'Highlight', 'Hint', 'Checklist', 'Help', 'Dashboard')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/tour/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Tour/CHANGELOG.md'
        }
    }
}
