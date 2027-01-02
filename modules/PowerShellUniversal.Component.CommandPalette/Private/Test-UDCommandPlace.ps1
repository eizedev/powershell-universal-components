function Test-UDCommandPlace {
    <#
    .SYNOPSIS
        Whether a search of a source may start now.
    .DESCRIPTION
        The rules, each so that one source does not hold up the others:
          - all searches together have -Max places, one source at most -MaxPerSource
          - a source that never answered gets one place, since nobody knows how slow it is
          - a source's further places leave a quarter free, so sources that suddenly hang do not take all
          - slow sources share half of the places that no hanging search holds, and a quarter while quick ones are turned away
    .PARAMETER Max
        The places for all sources.
    .PARAMETER MaxPerSource
        The places for one source.
    .PARAMETER Running
        How many searches run.
    .PARAMETER Mine
        How many of them are of this source.
    .PARAMETER Slow
        How many are of slow sources, without the hanging ones.
    .PARAMETER Hanging
        How many run for longer than the palette waits.
    .PARAMETER IsKnown
        The source has answered before.
    .PARAMETER IsSlow
        The source is slow.
    .PARAMETER IsCrowded
        A quick source was turned away in the last second.
    .EXAMPLE
        Test-UDCommandPlace -Max 8 -MaxPerSource 4 -Running 3 -Mine 1 -IsKnown
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param(
        [Parameter(Mandatory)][int]$Max,
        [Parameter(Mandatory)][int]$MaxPerSource,
        [int]$Running,
        [int]$Mine,
        [int]$Slow,
        [int]$Hanging,
        [switch]$IsKnown,
        [switch]$IsSlow,
        [switch]$IsCrowded
    )
    if ($Running -ge $Max) { return $false }
    if ($Mine -ge $(if ($IsKnown) { $MaxPerSource } else { 1 })) { return $false }
    if ($Mine -and $Running -ge $Max - [Math]::Ceiling($Max / 4)) { return $false }
    if ($IsSlow -and $Slow -ge [Math]::Ceiling(($Max - $Hanging) / $(if ($IsCrowded) { 4 } else { 2 }))) { return $false }
    $true
}
