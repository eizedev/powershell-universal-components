@{
    RootModule        = 'PowerShellUniversal.Component.Survey.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '1b62a196-7a44-45da-982c-0490c7032450'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Forms for PowerShell Universal apps (docs: https://powershell-universal-components.eize.dev/survey/): several servers, accounts or rooms in one request, fields and steps that depend on each other, lists from PowerShell and a review, built with commands or from a SurveyJS JSON definition.'
    # PSU 2026 runs apps in PowerShell 7 (integrated SDK or an external pwsh environment)
    PowerShellVersion = '7.4'
    FunctionsToExport = @('ConvertTo-UDSurveyDefinition', 'New-UDSurvey', 'New-UDSurveyError', 'New-UDSurveyField', 'New-UDSurveyGroup', 'New-UDSurveyStep', 'Set-UDSurvey')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            # "PowerShellUniversal" lists the module in PSU's admin console and the Devolutions gallery
            Tags         = @('PowerShellUniversal', 'UniversalDashboard', 'PSU', 'Form', 'Survey', 'SurveyJS', 'Wizard', 'Stepper')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/survey/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Survey/CHANGELOG.md'
        }
    }
}
