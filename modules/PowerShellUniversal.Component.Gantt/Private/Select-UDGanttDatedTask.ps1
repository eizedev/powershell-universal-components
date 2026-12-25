function Select-UDGanttDatedTask {
    <#
    .SYNOPSIS
        The rows of ConvertTo-UDGanttData the chart may be able to place: those with a start, and phases
        without one. Whether such a phase has a dated task, only the chart's whole list says
        (ConvertTo-UDGanttTaskList).
    .PARAMETER Tasks
        The tasks of ConvertTo-UDGanttTask.
    .PARAMETER Problems
        Gets what is left out, for Write-UDGanttProblem: the ids of phases that load their tasks on demand
        in Unloaded, the number of other tasks in Start.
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
    $parents = [System.Collections.Generic.HashSet[string]]::new([string[]]@($Tasks.parent | Where-Object { $_ }))
    $Problems.Unloaded = [System.Collections.Generic.List[string]]::new()
    $placed = foreach ($task in $Tasks) {
        if ($task.start) { $task }
        elseif ($task.hasChildren -and -not $parents.Contains($task.id)) { $Problems.Unloaded.Add($task.id) }
        elseif ($task.kind -notin 'task', 'milestone' -and ($parents.Contains($task.id) -or $task.kind -eq 'summary')) { $task }
        else { $Problems.Start++ }
    }
    , @($placed)
}
