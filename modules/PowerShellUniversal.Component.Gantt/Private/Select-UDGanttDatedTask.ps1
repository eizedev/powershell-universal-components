function Select-UDGanttDatedTask {
    <#
    .SYNOPSIS
        The tasks the chart can place: those with a start, and phases without one that have a task with a
        start below them.
    .PARAMETER Tasks
        The tasks of ConvertTo-UDGanttTask.
    .PARAMETER Problems
        Gets what is left out, for Write-UDGanttProblem: the ids of phases in Empty and in Unloaded, the
        number of other tasks in Start.
    .EXAMPLE
        Select-UDGanttDatedTask -Tasks $tasks -Problems $problems
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Tasks,
        [Parameter(Mandatory)][hashtable]$Problems
    )
    # the browser compares ids by case too, and shows the first row of each id
    $byId = [System.Collections.Generic.Dictionary[string, object]]::new()
    $parents = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($task in $Tasks) {
        [void]$byId.TryAdd($task.id, $task)
        if ($task.parent) { [void]$parents.Add($task.parent) }
    }
    $spans = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($task in $Tasks) {
        if (-not $task.start) { continue }
        # only a phase takes its dates from the tasks below it
        for ($up = $task.parent; $up -and $byId.ContainsKey($up) -and $byId[$up].kind -notin 'task', 'milestone' -and $spans.Add($up); $up = $byId[$up].parent) { continue }
    }
    $Problems.Empty = [System.Collections.Generic.List[string]]::new()
    $Problems.Unloaded = [System.Collections.Generic.List[string]]::new()
    $placed = foreach ($task in $Tasks) {
        if ($task.start -or $spans.Contains($task.id)) { $task }
        elseif ($task.hasChildren -and -not $parents.Contains($task.id)) { $Problems.Unloaded.Add($task.id) }
        elseif ($parents.Contains($task.id) -or $task.kind -eq 'summary') { $Problems.Empty.Add($task.id) }
        else { $Problems.Start++ }
    }
    , @($placed)
}
