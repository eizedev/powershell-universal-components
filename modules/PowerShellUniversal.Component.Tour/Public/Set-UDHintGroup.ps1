function Set-UDHintGroup {
    <#
    .SYNOPSIS
        Shows, hides, opens or restores the hints on the reader's page.
    .DESCRIPTION
        Give one of -Show, -Hide, -Open, -Dismiss and -Restore.
    .PARAMETER Id
        The -Id of New-UDHintGroup.
    .PARAMETER Show
        Shows the points.
    .PARAMETER Hide
        Hides them until -Show or the next visit.
    .PARAMETER Open
        Opens the hint with this -Name.
    .PARAMETER Dismiss
        Dismisses the hint with this -Name, as its button does.
    .PARAMETER Restore
        Brings back the hints the reader dismissed.
    .PARAMETER Name
        With -Restore, only the hint with this -Name.
    .EXAMPLE
        New-UDButton -Text 'Show the hints again' -OnClick { Set-UDHintGroup -Id 'news' -Restore }
    .OUTPUTS
        None.
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Show', Justification = 'It chooses the parameter set, which is the action.')]
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Hide', Justification = 'It chooses the parameter set, which is the action.')]
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Restore', Justification = 'It chooses the parameter set, which is the action.')]
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, ParameterSetName = 'Show')][switch]$Show,
        [Parameter(Mandatory, ParameterSetName = 'Hide')][switch]$Hide,
        [Parameter(Mandatory, ParameterSetName = 'Open')][string]$Open,
        [Parameter(Mandatory, ParameterSetName = 'Dismiss')][string]$Dismiss,
        [Parameter(Mandatory, ParameterSetName = 'Restore')][switch]$Restore,
        [Parameter(ParameterSetName = 'Restore')][ValidateNotNullOrEmpty()][string]$Name
    )
    $hint = switch ($PSCmdlet.ParameterSetName) { 'Open' { $Open } 'Dismiss' { $Dismiss } 'Restore' { $Name } }
    # a switch set to $false asks for nothing
    if (-not $PSBoundParameters[$PSCmdlet.ParameterSetName]) { return }
    if ($PSCmdlet.ShouldProcess($Id, $PSCmdlet.ParameterSetName)) {
        Send-UDTourCommand -Id $Id -Action $PSCmdlet.ParameterSetName.ToLowerInvariant() -Value ($hint ? @{ hint = $hint } : @{})
    }
}
