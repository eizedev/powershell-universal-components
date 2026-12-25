function Get-UDGanttSpannedId {
    <#
    .SYNOPSIS
        The ids of the phases that have a task with a start below them, and so can take their dates from it.
    .PARAMETER Tasks
        The tasks of ConvertTo-UDGanttTask.
    .EXAMPLE
        (Get-UDGanttSpannedId -Tasks $tasks).Contains('phase1')
    .OUTPUTS
        System.Collections.Generic.HashSet[string]
    #>
    [CmdletBinding()]
    [OutputType([System.Collections.Generic.HashSet[string]])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Tasks)
    # the browser compares ids by case too, and shows the first row of each id
    $byId = [System.Collections.Generic.Dictionary[string, object]]::new()
    foreach ($task in $Tasks) { [void]$byId.TryAdd($task.id, $task) }
    $spans = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($task in $Tasks) {
        if (-not $task.start) { continue }
        # only a phase takes its dates from the tasks below it
        for ($up = $task.parent; $up -and $byId.ContainsKey($up) -and $byId[$up].kind -notin 'task', 'milestone' -and $spans.Add($up); $up = $byId[$up].parent) { continue }
    }
    , $spans
}
