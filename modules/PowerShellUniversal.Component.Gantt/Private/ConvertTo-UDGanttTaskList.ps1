function ConvertTo-UDGanttTaskList {
    <#
    .SYNOPSIS
        The tasks for the browser: ConvertTo-UDGanttData's output as it is, other rows converted with its
        default columns.
    .PARAMETER InputObject
        The tasks of -Tasks (New-UDGantt, Set-UDGanttData).
    .PARAMETER Column
        The names of -Columns: those that are not the chart's own are kept as fields of converted rows.
    .EXAMPLE
        ConvertTo-UDGanttTaskList -InputObject $rows -Column 'title', 'owner'
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject, [string[]]$Column)
    if ($null -eq $InputObject) { return , @() }
    # several results of ConvertTo-UDGanttData in one list, each a list of its own
    $list = @($InputObject | ForEach-Object { $_ } | Where-Object { $null -ne $_ })
    $isTask = { $_.PSObject.TypeNames -contains 'UDGantt.Task' }
    $others = @($list | Where-Object { -not (& $isTask) })
    if (-not $others.Count) { return , $list }
    $own = @($Column | Where-Object { $_ -and $_ -notin 'title', 'start', 'end', 'days', 'progress', 'type' })
    $arguments = if ($own.Count) { @{ Fields = $own } } else { @{} }
    $converted = ConvertTo-UDGanttData -InputObject ($InputObject -is [scriptblock] ? $InputObject : $others) @arguments
    , ([object[]]@($list | Where-Object $isTask) + $converted)
}
