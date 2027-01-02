function New-UDCommandPaletteShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.CommandPalette.
    .EXAMPLE
        New-PSUApp -Name 'CommandPaletteShowcase' -BaseUrl '/commandpalette' -Content { New-UDCommandPaletteShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDCommandPaletteShowcase
