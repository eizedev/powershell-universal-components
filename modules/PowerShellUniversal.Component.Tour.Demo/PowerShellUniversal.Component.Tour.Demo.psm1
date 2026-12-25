function New-UDTourShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.Tour.
    .DESCRIPTION
        A small portal for machines that explains itself: a welcome tour over two pages, a first order the
        reader makes step by step, hints, and a checklist that ticks itself off. A third page shows each
        building block alone. All data is invented, and an order goes nowhere.
        Use it as the whole content of an app:
            Import-Module PowerShellUniversal.Component.Tour.Demo
            New-UDTourShowcase
    .EXAMPLE
        New-PSUApp -Name 'TourShowcase' -BaseUrl '/tour' -Content { New-UDTourShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess (as New-UDTour)
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDTourShowcase
