function Write-UDGanttUnknownTask {
    <#
    .SYNOPSIS
        Warns about dependencies on and parents that are tasks the chart does not have, and about parents in a circle.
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
    $short = { (@($args[0] | Select-Object -First 5) -join ', ') + ($args[0].Count -gt 5 ? ', ...' : '') }
    if ($unknown.Count) { Write-Warning ('New-UDGantt: dependencies left out, because the chart has no task with the id: {0}.' -f (& $short $unknown)) }
    $parents = [System.Collections.Generic.Dictionary[string, string]]::new()
    foreach ($task in $Tasks) { [void]$parents.TryAdd($task.id, [string]$task.parent) }
    $lost = @($parents.Values | Where-Object { $_ -and -not $known.Contains($_) } | Sort-Object -Unique -CaseSensitive)
    if ($lost.Count) { Write-Warning ('New-UDGantt: tasks stand at the top, because the chart has no task with the id of their parent: {0}.' -f (& $short $lost)) }
    $circle = @(foreach ($id in $parents.Keys) {
            $seen = [System.Collections.Generic.HashSet[string]]::new()
            for ($up = $parents[$id]; $up -and $up -cne $id -and $seen.Add($up); $up = $known.Contains($up) ? $parents[$up] : '') { continue }
            if ($up -ceq $id) { $id }
        })
    if ($circle.Count) { Write-Warning ('New-UDGantt: tasks stand at the top, because their parents lead back to themselves: {0}.' -f (& $short $circle)) }
}
