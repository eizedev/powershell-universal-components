function New-UDGanttShowcase {
    <#
    .SYNOPSIS
        Returns the showcase app of PowerShellUniversal.Component.Gantt.
    .DESCRIPTION
        The app has four pages: change (a short plan in days), migration (a server migration with
        dependencies to edit, add to and delete from, kept in the reader's session), rollout (an update in rings, whose sites load when a ring
        is opened, with a table of devices in the panel) and roadmap (initiatives over the quarters with
        their details). Data is generated, with dates counted from today or the current week.
        Use it as the whole content of an app:
            Import-Module PowerShellUniversal.Component.Gantt.Demo
            New-UDGanttShowcase
    .EXAMPLE
        New-PSUApp -Name 'GanttShowcase' -BaseUrl '/gantt' -Content { New-UDGanttShowcase }
    .OUTPUTS
        The app PSU renders (New-UDApp).
    #>
    # returns the app for PSU to render; changes no state, so no ShouldProcess (as New-UDGantt)
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    param()

    & (Join-Path $PSScriptRoot 'Apps' 'Showcase.ps1')
}

Export-ModuleMember -Function New-UDGanttShowcase
