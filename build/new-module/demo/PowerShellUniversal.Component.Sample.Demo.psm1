function New-UDSampleShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.Sample.
    .EXAMPLE
        New-PSUApp -Name 'SampleShowcase' -BaseUrl '/sample' -Content { New-UDSampleShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDSampleShowcase
