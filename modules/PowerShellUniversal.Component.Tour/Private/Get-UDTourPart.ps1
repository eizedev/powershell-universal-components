function Get-UDTourPart {
    <#
    .SYNOPSIS
        The steps, hints or items given to a command, as an array, also of one or none.
    .PARAMETER InputObject
        What the app gave: the parts, or a script block that returns them.
    .PARAMETER Kind
        The part's mark: tourStep, hint or checklistItem.
    .PARAMETER Hint
        The error for anything else.
    .EXAMPLE
        Get-UDTourPart -InputObject $Steps -Kind tourStep -Hint 'New-UDTour: -Steps takes the steps of New-UDTourStep.'
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([AllowNull()][object]$InputObject, [Parameter(Mandatory)][string]$Kind, [Parameter(Mandatory)][string]$Hint)
    if ($InputObject -is [scriptblock]) { $InputObject = & $InputObject }
    $parts = @($InputObject | Where-Object { $null -ne $_ })
    foreach ($part in $parts) {
        if ($part -isnot [System.Collections.IDictionary] -or $part['part'] -ne $Kind) { Stop-UDTourCommand -Id 'Parts' -Message $Hint }
    }
    , $parts
}
