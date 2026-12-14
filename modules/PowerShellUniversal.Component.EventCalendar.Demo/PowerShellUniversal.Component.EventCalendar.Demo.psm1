function New-UDEventCalendarShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.EventCalendar.
    .DESCRIPTION
        The app has three pages: operations (patch windows built as a monthly series, changes and
        backup jobs, with details, machines as links and actions that open a modal), team (vacations,
        on-call duty and public holidays, one row per person) and rooms (booking by selecting a range,
        kept in the reader's session). Data is generated with a fixed seed, with dates counted from the
        current week.
        Use it as the whole content of an app:
            Import-Module PowerShellUniversal.Component.EventCalendar.Demo
            New-UDEventCalendarShowcase
    .EXAMPLE
        New-PSUApp -Name 'EventCalendarShowcase' -BaseUrl '/calendar' -Content { New-UDEventCalendarShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess (as New-UDEventCalendar)
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDEventCalendarShowcase
