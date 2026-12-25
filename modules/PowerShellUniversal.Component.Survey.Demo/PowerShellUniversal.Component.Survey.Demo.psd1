@{
    RootModule        = 'PowerShellUniversal.Component.Survey.Demo.psm1'
    ModuleVersion     = '0.1.0'
    GUID              = '36ec8959-0700-492a-aeeb-9570bf4261fb'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.Survey (docs: https://powershell-universal-components.eize.dev/survey/demo/): a server request whose steps follow the answers, several servers in one request, a form from a table and a form from a JSON file, all with invented data.'
    PowerShellVersion = '7.4'
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Survey'; ModuleVersion = '0.1.0' })
    FunctionsToExport = @('New-UDSurveyShowcase')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Survey', 'Form', 'SurveyJS', 'Wizard', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/survey/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Survey.Demo/CHANGELOG.md'
        }
    }
}
