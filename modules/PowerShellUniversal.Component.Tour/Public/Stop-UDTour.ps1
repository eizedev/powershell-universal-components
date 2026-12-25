function Stop-UDTour {
    <#
    .SYNOPSIS
        Ends a guided tour on the reader's page.
    .DESCRIPTION
        The tour does not count as seen. Does nothing while the tour does not run.
    .PARAMETER Id
        The -Id of New-UDTour.
    .EXAMPLE
        Stop-UDTour -Id 'welcome'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Stop tour')) { Send-UDTourCommand -Id $Id -Action stop }
}
