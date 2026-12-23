function New-UDSurveyShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.Survey.
    .DESCRIPTION
        The app has four pages: a server request (steps and lists that follow the answers, repeating
        disks, checks in PowerShell and a draft that survives a reload), an order of several servers with
        an entry for each, an onboarding form whose fields are rows of a CSV file, and an incident review from a SurveyJS definition in a JSON file. All data
        is invented. The draft stays in the reader's session; a finished form shows what PowerShell
        received and sends it nowhere.
        Use it as the whole content of an app:
            Import-Module PowerShellUniversal.Component.Survey.Demo
            New-UDSurveyShowcase
    .EXAMPLE
        New-PSUApp -Name 'SurveyShowcase' -BaseUrl '/survey' -Content { New-UDSurveyShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess (as New-UDSurvey)
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDSurveyShowcase
