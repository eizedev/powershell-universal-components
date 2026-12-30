function ConvertTo-UDGanttTask {
    <#
    .SYNOPSIS
        One task of ConvertTo-UDGanttData from its row; nothing for a row without an id.
    .PARAMETER Row
        The row, from ConvertTo-PSUComponentData.
    .PARAMETER Map
        The mapping parameters of ConvertTo-UDGanttData, by name.
    .PARAMETER Fields
        The further columns: name and column or script block.
    .PARAMETER Problems
        Counts what was left out, for Write-UDGanttProblem.
    .PARAMETER ExclusiveEnd
        The ends name the first moment after the task.
    .EXAMPLE
        ConvertTo-UDGanttTask -Row $row -Map $map -Fields ([ordered]@{}) -Problems $problems
    .OUTPUTS
        UDGantt.Task (Task.cs)
    #>
    [CmdletBinding()]
    [OutputType('UDGantt.Task')]
    param(
        [Parameter(Mandatory)][object]$Row,
        [Parameter(Mandatory)][hashtable]$Map,
        [Parameter(Mandatory)][System.Collections.IDictionary]$Fields,
        [Parameter(Mandatory)][hashtable]$Problems,
        [switch]$ExclusiveEnd
    )
    $value = @{}
    foreach ($name in $Map.Keys) { $value[$name] = Get-PSUComponentField -Row $Row -Map $Map[$name] }
    if ('' -eq [string]$value.Id) { $Problems.Id++; return }
    $start = [string](ConvertTo-UDGanttDate $value.Start)
    $end = ConvertTo-UDGanttEnd -Value $value.End -Start $start -Exclusive:$ExclusiveEnd
    if ([string]$value.End -and -not $end) { $Problems.End++ }
    # ISO 8601 texts compare as text
    if (@($start, $end) | Where-Object { $_ -and ($_ -lt '1901' -or $_ -ge '2200') }) { $Problems.Far++ }
    # not with -as: it reads the comma of 1,5 as a separator of thousands
    $progress = 0.0
    $number = [System.Convert]::ToString($value.Progress, [cultureinfo]::InvariantCulture)
    if (-not [double]::TryParse($number, [System.Globalization.NumberStyles]::Float, [cultureinfo]::InvariantCulture, [ref]$progress)) { $progress = $null }
    # both are ISO 8601 texts; a day beside a time of day is compared by the day
    $length = [math]::Min($start.Length, "$end".Length)
    if ($start -and $end -and [string]::CompareOrdinal($end, 0, $start, 0, $length) -lt 0) { $Problems.Early++ }
    if ('' -eq $number) { $progress = $null }
    elseif ($null -eq $progress) { $Problems.Progress++; $progress = 0.0 }
    elseif ($progress -lt 0 -or $progress -gt 100) { $Problems.Outside++ }
    if ([string]$value.Kind -and $value.Kind -notin 'task', 'summary', 'milestone') { $Problems.Kind++ }
    # a list keeps ids with a comma; one text may name several
    $before = if ($value.DependsOn -is [string]) { $value.DependsOn -split ',' } else { $value.DependsOn }
    $further = [ordered]@{}
    foreach ($name in $Fields.Keys) {
        $field = Get-PSUComponentField -Row $Row -Map $Fields[$name]
        if (@($field).Where({ $_ -is [scriptblock] })) { $field = $null }
        $further[$name] = if ($field -is [string] -or $field -is [datetime] -or $field -is [datetimeoffset] -or $field -is [DateOnly]) { ConvertTo-UDGanttText $field -Iso } elseif ($null -eq $field -or $field -is [ValueType]) { $field } else { (@($field) | ForEach-Object { ConvertTo-UDGanttText $_ }) -join ', ' }
    }
    $task = (Get-UDGanttTaskType)::new()
    # the class has a suffix of its version; this name stays
    $task.PSObject.TypeNames.Insert(0, 'UDGantt.Task')
    $values = @{
        id          = [string]$value.Id
        title       = [string]$value.Title
        start       = $start ? $start : $null
        end         = $end ? $end : $null
        parent      = [string]$value.Parent ? [string]$value.Parent : $null
        # a summary without one takes that of the tasks below it
        progress    = $progress
        type        = [string]$value.Type ? [string]$value.Type : $null
        kind        = [string]$value.Kind ? [string]$value.Kind : $null
        dependsOn   = @($before | ForEach-Object { "$_".Trim() } | Where-Object { $_ })
        hasChildren = $value.HasChildren -eq $true
        fields      = [pscustomobject]$further
        details     = @()
    }
    foreach ($name in $values.Keys) { $task.$name = $values[$name] }
    $task
}
