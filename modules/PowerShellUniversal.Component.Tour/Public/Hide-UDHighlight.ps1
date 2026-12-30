function Hide-UDHighlight {
    <#
    .SYNOPSIS
        Ends a highlight on the reader's page.
    .DESCRIPTION
        Does nothing when it does not show.
    .PARAMETER Id
        The -Id of New-UDHighlight.
    .EXAMPLE
        Hide-UDHighlight -Id 'look'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Hide highlight')) { Send-UDTourCommand -Id $Id -Action hide }
}
