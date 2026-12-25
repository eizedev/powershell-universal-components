function New-UDMediaShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.Media.
    .DESCRIPTION
        The app has seven pages: a start page, key figures that change while you watch, carousels, the module together with PSU's
        own components, a gallery in four layouts, two pictures to compare, and a video. The drawings and the
        film come with the module; the app loads nothing from the internet.
        Use it as the whole content of an app:
            Import-Module PowerShellUniversal.Component.Media.Demo
            New-UDMediaShowcase
    .EXAMPLE
        New-PSUApp -Name 'MediaShowcase' -BaseUrl '/media' -Content { New-UDMediaShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess (as New-UDCarousel)
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDMediaShowcase
