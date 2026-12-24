function Write-UDMediaUnused {
    <#
    .SYNOPSIS
        Warns about parameters that do nothing together with the others, such as -Interval without -AutoPlay.
    .PARAMETER Command
        The command, for the message.
    .PARAMETER Bound
        The command's $PSBoundParameters.
    .PARAMETER Name
        The parameters that do nothing now.
    .PARAMETER Because
        Why, as the end of the sentence.
    .EXAMPLE
        if (-not $AutoPlay) { Write-UDMediaUnused -Command New-UDCarousel -Bound $PSBoundParameters -Name Interval -Because 'without -AutoPlay' }
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$Command,
        [Parameter(Mandatory)][System.Collections.IDictionary]$Bound,
        [Parameter(Mandatory)][string[]]$Name,
        [Parameter(Mandatory)][string]$Because
    )
    foreach ($parameter in $Name) {
        if (-not $Bound.ContainsKey($parameter)) { continue }
        # a switch set to false asks for nothing
        if ($Bound[$parameter] -is [switch] -and -not $Bound[$parameter]) { continue }
        Write-Warning "${Command}: -$parameter does nothing $Because."
    }
}
