function Exit-UDCommandSearch {
    <#
    .SYNOPSIS
        Gives the place of a search back and remembers how long its source took.
    .PARAMETER Place
        What Enter-UDCommandSearch returned.
    .EXAMPLE
        Exit-UDCommandSearch -Place $place
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][string]$Place)
    Use-UDCommandState {
        param($State, $Place)
        $search = $State.Running[$Place]
        if (-not $search) { return }
        $State.Running.Remove($Place)
        $ms = [System.Diagnostics.Stopwatch]::GetElapsedTime($search.Started).TotalMilliseconds
        $before = $State.Speed[$search.Source]
        # the last searches count most, so a source that got well is fast again soon
        $State.Speed[$search.Source] = if ($null -eq $before) { $ms } else { $before * 0.5 + $ms * 0.5 }
    } $Place
}
