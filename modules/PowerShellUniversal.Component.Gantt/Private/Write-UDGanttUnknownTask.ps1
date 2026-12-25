function Write-UDGanttUnknownTask {
    <#
    .SYNOPSIS
        Warns about dependencies on tasks the chart does not have.
    .PARAMETER Tasks
        The tasks of the chart, from ConvertTo-UDGanttTaskList.
    .PARAMETER Links
        The dependencies of -Links, from ConvertTo-UDGanttLink.
    .EXAMPLE
        Write-UDGanttUnknownTask -Tasks $tasks -Links $links
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([AllowEmptyCollection()][object[]]$Tasks, [AllowEmptyCollection()][object[]]$Links)
    # the browser compares ids by case too
    $known = [System.Collections.Generic.HashSet[string]]::new([string[]]@($Tasks.id))
    $named = @($Tasks.dependsOn; $Links.source; $Links.target)
    $unknown = @($named | Where-Object { $_ -and -not $known.Contains([string]$_) } | Sort-Object -Unique -CaseSensitive)
    if (-not $unknown.Count) { return }
    $shown = ($unknown | Select-Object -First 5) -join ', '
    if ($unknown.Count -gt 5) { $shown += ', ...' }
    Write-Warning ('New-UDGantt: dependencies left out, because the chart has no task with the id: {0}.' -f $shown)
}
