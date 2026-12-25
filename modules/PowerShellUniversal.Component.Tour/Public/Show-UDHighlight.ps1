function Show-UDHighlight {
    <#
    .SYNOPSIS
        Lights up a component on the reader's page.
    .DESCRIPTION
        Shows the New-UDHighlight with this -Id. What is given here counts for this time only.
        It ends a tour or another highlight that is running.
    .PARAMETER Id
        The -Id of New-UDHighlight.
    .PARAMETER Element
        Another element than New-UDHighlight has.
    .PARAMETER Title
        Another heading.
    .PARAMETER Text
        Another text.
    .PARAMETER Side
        Another side, as in New-UDHighlight.
    .PARAMETER Align
        Another edge, as in New-UDHighlight.
    .PARAMETER HideAfter
        Another time, in milliseconds.
    .EXAMPLE
        Show-UDHighlight -Id 'look' -Element 'srv-01' -Text 'Restarted 3 times today.'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [string]$Element,
        [string]$Title,
        [string]$Text,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left', 'Over')][string]$Side,
        [ValidateSet('Start', 'Center', 'End')][string]$Align,
        [ValidateRange(0, [int]::MaxValue)][int]$HideAfter
    )
    $changes = @{}
    Add-UDTourProp -Component $changes -Bound $PSBoundParameters -Name Element, Title, Text, Side, Align, HideAfter
    if ($PSCmdlet.ShouldProcess($Id, 'Show highlight')) { Send-UDTourCommand -Id $Id -Action show -Value @{ changes = $changes } }
}
