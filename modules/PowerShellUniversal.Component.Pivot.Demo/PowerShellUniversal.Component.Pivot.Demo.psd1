@{
    RootModule        = 'PowerShellUniversal.Component.Pivot.Demo.psm1'
    ModuleVersion     = '0.8.0'
    GUID              = 'b551b13d-c6fd-47ba-b311-54643c7d2b72'
    Author            = 'eizedev'
    CompanyName       = 'eizedev'
    Copyright         = '(c) 2026 eizedev. MIT License.'
    Description       = 'Showcase app for PowerShellUniversal.Component.Pivot (docs: https://powershell-universal-components.eize.dev/pivot/demo/): pivot reports on software release cycles (endoflife.date) and weather (Open-Meteo) with shipped snapshots or live data, your own CSV, JSON and Excel files read in the browser, the report as an Excel workbook or HTML file, rows from a pivotkit-server for the signed-in person, and a 5,000-row ticket report with templates, events, charts and page layouts; English and German.'
    PowerShellVersion = '7.4'
    # the pivot report itself; PSU loads it from its Modules folder or the gallery
    RequiredModules   = @(@{ ModuleName = 'PowerShellUniversal.Component.Pivot'; ModuleVersion = '0.13.0' })
    FunctionsToExport = @('New-UDPivotShowcase', 'Get-UDPivotShowcaseData')
    CmdletsToExport   = @()
    VariablesToExport = @()
    AliasesToExport   = @()
    PrivateData       = @{
        PSData = @{
            Tags         = @('PowerShellUniversal', 'Pivot', 'PivotTable', 'Report', 'Dashboard', 'Demo')
            LicenseUri   = 'https://github.com/eizedev/powershell-universal-components/blob/main/LICENSE'
            ProjectUri   = 'https://powershell-universal-components.eize.dev/pivot/demo/'
            ReleaseNotes = 'https://github.com/eizedev/powershell-universal-components/blob/main/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md'
        }
    }
}
