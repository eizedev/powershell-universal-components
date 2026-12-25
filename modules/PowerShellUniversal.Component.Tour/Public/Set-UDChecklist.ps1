function Set-UDChecklist {
    <#
    .SYNOPSIS
        Opens, closes, ticks or empties a checklist on the reader's page.
    .DESCRIPTION
        Give one of -Open, -Close, -Complete, -Uncomplete and -Reset.
    .PARAMETER Id
        The -Id of New-UDChecklist.
    .PARAMETER Open
        Opens the list.
    .PARAMETER Close
        Closes it; its button stays.
    .PARAMETER Complete
        Ticks the items with these -Name values.
    .PARAMETER Uncomplete
        Takes their tick away.
    .PARAMETER Reset
        Takes every tick away.
    .EXAMPLE
        New-UDForm -Content { New-UDTextbox -Id 'name' } -OnSubmit {
            Save-Order $EventData
            Set-UDChecklist -Id 'firstSteps' -Complete 'order'
        }
    .OUTPUTS
        None.
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Open', Justification = 'It chooses the parameter set, which is the action.')]
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Close', Justification = 'It chooses the parameter set, which is the action.')]
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Reset', Justification = 'It chooses the parameter set, which is the action.')]
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, ParameterSetName = 'Open')][switch]$Open,
        [Parameter(Mandatory, ParameterSetName = 'Close')][switch]$Close,
        [Parameter(Mandatory, ParameterSetName = 'Complete')][string[]]$Complete,
        [Parameter(Mandatory, ParameterSetName = 'Uncomplete')][string[]]$Uncomplete,
        [Parameter(Mandatory, ParameterSetName = 'Reset')][switch]$Reset
    )
    $names = switch ($PSCmdlet.ParameterSetName) { 'Complete' { $Complete } 'Uncomplete' { $Uncomplete } }
    # a switch set to $false asks for nothing
    if (-not $PSBoundParameters[$PSCmdlet.ParameterSetName]) { return }
    if ($PSCmdlet.ShouldProcess($Id, $PSCmdlet.ParameterSetName)) {
        Send-UDTourCommand -Id $Id -Action $PSCmdlet.ParameterSetName.ToLowerInvariant() -Value ($names ? @{ items = @($names) } : @{})
    }
}
