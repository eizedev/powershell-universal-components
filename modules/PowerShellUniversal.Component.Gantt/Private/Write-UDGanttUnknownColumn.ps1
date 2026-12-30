function Write-UDGanttUnknownColumn {
    <#
    .SYNOPSIS
        Warns about names in -Columns that are neither the chart's own nor a field of any task.
    .PARAMETER Tasks
        The tasks of the chart, from ConvertTo-UDGanttTaskList.
    .PARAMETER Column
        The names of -Columns.
    .EXAMPLE
        Write-UDGanttUnknownColumn -Tasks $tasks -Column 'title', 'owner'
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([AllowEmptyCollection()][object[]]$Tasks, [AllowNull()][string[]]$Column)
    $unknown = @($Column | Where-Object { $_ -and $_ -notin 'title', 'start', 'end', 'days', 'progress', 'type' } | Where-Object {
            $name = $_
            -not $Tasks.Where({ $_.fields.PSObject.Properties[$name] }, 'First').Count
        })
    if ($unknown.Count) { Write-Warning ('New-UDGantt: -Columns names {0}, which no task has. Pass it on with ConvertTo-UDGanttData -Fields.' -f ($unknown -join ', ')) }
}
