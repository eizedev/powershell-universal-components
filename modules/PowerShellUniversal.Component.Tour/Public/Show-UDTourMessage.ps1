function Show-UDTourMessage {
    <#
    .SYNOPSIS
        Says something in the window of a running tour, such as why it does not go on.
    .DESCRIPTION
        The window shakes a little and shows the text below the step.
    .PARAMETER Id
        The -Id of New-UDTour.
    .PARAMETER Text
        What to say.
    .EXAMPLE
        Show-UDTourMessage -Id 'welcome' -Text 'This name is taken.'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, Position = 1)][string]$Text
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Show message')) { Send-UDTourCommand -Id $Id -Action nudge -Value @{ text = $Text } }
}
