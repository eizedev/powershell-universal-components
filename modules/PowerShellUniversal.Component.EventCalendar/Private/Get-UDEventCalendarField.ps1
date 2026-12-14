function Get-UDEventCalendarField {
    <#
    .SYNOPSIS
        One mapped value of a row: a column, matched without regard to case, or a script block's result.
    .DESCRIPTION
        ConvertTo-UDEventCalendarData maps its -Title, -Start, -Resource and the rest with it. A string
        names a column of the row; a script block runs with the row as $_ (dates in it are ISO 8601 text
        already). Dates a script block returns become ISO 8601 text.
    .PARAMETER Row
        The row, from ConvertTo-PSUComponentData.
    .PARAMETER Map
        The column name or script block; $null gives $null.
    .EXAMPLE
        Get-UDEventCalendarField -Row $row -Map 'Start'
    .OUTPUTS
        System.Object
    #>
    [CmdletBinding()]
    [OutputType([object])]
    param([Parameter(Mandatory)][object]$Row, [AllowNull()][object]$Map)
    if ($null -eq $Map) { return $null }
    if ($Map -is [scriptblock]) {
        $value = ForEach-Object -InputObject $Row -Process $Map
    }
    else {
        $property = $Row.PSObject.Properties[[string]$Map]
        $value = if ($property) { $property.Value } else { $null }
    }
    if ($value -is [datetime] -or $value -is [datetimeoffset]) { return $value.ToString('o', [cultureinfo]::InvariantCulture) }
    $value
}
