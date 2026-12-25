function ConvertTo-UDGanttTaskList {
    <#
    .SYNOPSIS
        The tasks for the browser: ConvertTo-UDGanttData's output as it is, other rows converted with its
        default columns. Phases without a dated task anywhere in the list are left out with a warning. An id that
        several rows have gets a warning.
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
    if ($others.Count) {
        $own = @($Column | Where-Object { $_ -and $_ -notin 'title', 'start', 'end', 'days', 'progress', 'type' })
        $arguments = if ($own.Count) { @{ Fields = $own } } else { @{} }
        $converted = ConvertTo-UDGanttData -InputObject ($InputObject -is [scriptblock] ? $InputObject : $others) @arguments
        $list = [object[]]@($list | Where-Object $isTask) + $converted
    }
    # ConvertTo-UDGanttData sees one list only
    $twice = @($list.id | Group-Object -CaseSensitive -NoElement | Where-Object Count -GT 1)
    if ($twice) {
        Write-Warning ('-Tasks: ids that several rows have, of which the chart shows the first: {0}{1}. Lists shown together need ids of their own.' -f (@($twice.Name | Select-Object -First 5) -join ', '), ($twice.Count -gt 5 ? ', ...' : ''))
    }
    # phases and their tasks can come in lists of their own, so only the whole list tells which phase has no dates
    $spans = Get-UDGanttSpannedId -Tasks $list
    $placed = @($list | Where-Object { $_.start -or $spans.Contains($_.id) })
    if ($placed.Count -lt $list.Count) {
        $empty = @($list | Where-Object { -not $_.start -and -not $spans.Contains($_.id) })
        Write-Warning ('-Tasks: phases left out that have no start, and no task with a start below them: {0}{1}.' -f (@($empty.id | Select-Object -First 5) -join ', '), ($empty.Count -gt 5 ? ', ...' : ''))
    }
    , $placed
}
