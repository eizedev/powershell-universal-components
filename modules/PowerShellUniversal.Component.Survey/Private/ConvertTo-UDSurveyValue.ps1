function ConvertTo-UDSurveyValue {
    <#
    .SYNOPSIS
        An answer as it travels to the browser: dates as wall-clock text, rows and objects as dictionaries.
    .DESCRIPTION
        Not the shared ConvertTo-PSUComponentData: that one hands on rows with instants for charts and
        tables, here a single value or a nested answer keeps the date and time its field shows.
    .PARAMETER Value
        The answer, or the whole context: a hashtable, an object, a DataRow, a list or a single value.
    .PARAMETER Only
        Of an object with names, only these; the rest is not read.
    .PARAMETER Depth
        How deep the value lies; set by the function itself.
    .PARAMETER Count
        One number, how many values it has read so far; set by the function itself.
    .EXAMPLE
        ConvertTo-UDSurveyValue @{ start = Get-Date }
    .OUTPUTS
        A value ConvertTo-Json writes as SurveyJS expects it.
    #>
    [CmdletBinding()]
    param([Parameter(Position = 0)][AllowNull()][object]$Value, [System.Collections.Generic.HashSet[string]]$Only, [int]$Depth = 0, [int[]]$Count = @(0))

    # an object may hold itself, or, like a file or a process, half the system
    if ($Depth -gt 20 -or ++$Count[0] -gt 20000) { Stop-UDSurvey -Id 'Context' -Message 'An answer holds itself, has more than 20 levels, or has more than 20000 values. Give only what the field shows, e.g. $file.Name in place of $file.' }
    if ($null -eq $Value -or $Value -is [DBNull]) { return $null }
    if ($Value -is [datetime] -or $Value -is [datetimeoffset]) { return $Value.ToString('yyyy-MM-ddTHH:mm:ss', [cultureinfo]::InvariantCulture) }
    if ($Value -is [string] -or $Value -is [ValueType]) { return ($Value -is [enum] -or $Value -is [guid] -or $Value -is [char] -or $Value -is [timespan]) ? [string]$Value : $Value }
    $below = @{ Depth = $Depth + 1; Count = $Count }
    if ($Value -is [System.Data.DataRowView]) { $Value = $Value.Row }
    if ($Value -is [System.Data.DataTable]) { $Value = $Value.Rows }
    $isTable = $Value -is [System.Collections.IDictionary]
    if (-not $isTable -and $Value -is [System.Collections.IEnumerable]) { return , @(foreach ($item in $Value) { ConvertTo-UDSurveyValue $item @below }) }
    $isRow = $Value -is [System.Data.DataRow]
    $names = if ($isRow) { $Value.Table.Columns.ColumnName } elseif ($isTable) { $Value.Keys } else { $Value.PSObject.Properties.Name }
    $object = [ordered]@{}
    foreach ($name in $names) {
        $key = [string]$name
        if ($null -ne $Only -and -not $Only.Contains($key) -and -not $Only.Contains(($key -creplace '-Comment$'))) { continue }
        $object[$key] = ConvertTo-UDSurveyValue ($isRow -or $isTable ? $Value[$name] : $Value.$name) @below
    }
    $object
}
