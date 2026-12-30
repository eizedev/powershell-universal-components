function Reset-UDTour {
    <#
    .SYNOPSIS
        Forgets that the reader has seen a tour.
    .DESCRIPTION
        With -AutoStart it comes again on the next visit. The tour's New-UDTour has to be on the page. Concerns only
        the reader whose page runs the script; a new -Version of New-UDTour shows it to everyone.
    .PARAMETER Id
        The -Id of New-UDTour.
    .EXAMPLE
        Reset-UDTour -Id 'welcome'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Forget tour')) { Send-UDTourCommand -Id $Id -Action reset }
}
