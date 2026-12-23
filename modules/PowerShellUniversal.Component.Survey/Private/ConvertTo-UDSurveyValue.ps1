function ConvertTo-UDSurveyValue {
    <#
    .SYNOPSIS
        An answer as it travels to the browser: dates as wall-clock text, rows and objects as dictionaries.
    .DESCRIPTION
        Not the shared ConvertTo-PSUComponentData: that one hands on rows with instants for charts and
        tables, here a single value or a nested answer keeps the date and time its field shows.
    .PARAMETER Value
        The answer, or the whole context: a hashtable, an object, a DataRow, a list or a single value.
    .EXAMPLE
        ConvertTo-UDSurveyValue @{ start = Get-Date }
    .OUTPUTS
        A value ConvertTo-Json writes as SurveyJS expects it.
    #>
    [CmdletBinding()]
    param([Parameter(Position = 0)][AllowNull()][object]$Value)

    if ($null -eq $Value -or $Value -is [DBNull]) { return $null }
    if ($Value -is [datetime] -or $Value -is [datetimeoffset]) { return $Value.ToString('yyyy-MM-ddTHH:mm:ss', [cultureinfo]::InvariantCulture) }
    if ($Value -is [string] -or $Value -is [ValueType]) { return ($Value -is [enum] -or $Value -is [guid] -or $Value -is [char] -or $Value -is [timespan]) ? [string]$Value : $Value }
    if ($Value -is [System.Data.DataRow]) {
        $row = [ordered]@{}
        foreach ($column in $Value.Table.Columns) { $row[$column.ColumnName] = ConvertTo-UDSurveyValue $Value[$column] }
        return $row
    }
    if ($Value -is [System.Collections.IDictionary]) {
        $copy = [ordered]@{}
        foreach ($key in $Value.Keys) { $copy[[string]$key] = ConvertTo-UDSurveyValue $Value[$key] }
        return $copy
    }
    if ($Value -is [System.Collections.IEnumerable]) { return , @(foreach ($item in $Value) { ConvertTo-UDSurveyValue $item }) }
    $object = [ordered]@{}
    foreach ($property in $Value.PSObject.Properties) { $object[$property.Name] = ConvertTo-UDSurveyValue $property.Value }
    $object
}
