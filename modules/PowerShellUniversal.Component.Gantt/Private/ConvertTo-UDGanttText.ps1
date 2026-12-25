function ConvertTo-UDGanttText {
    <#
    .SYNOPSIS
        A value of the details as text: a date as yyyy-MM-dd, with HH:mm where it has a time of day, anything else as
        ConvertTo-PSUComponentText writes it.
    .DESCRIPTION
        The rows' dates are the round-trip text of ConvertTo-PSUComponentData by the time -Details and -Fields see
        them. Only that text, with its seven decimals, counts as such a date: a text of the app stays as it is.
    .PARAMETER Value
        The value.
    .PARAMETER Iso
        Writes the date as the tasks carry theirs (ConvertTo-UDGanttDate), for the browser to format.
    .EXAMPLE
        ConvertTo-UDGanttText '2027-02-01T00:00:00.0000000'    # 2027-02-01
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Value, [switch]$Iso)
    $isDate = $Value -is [datetime] -or $Value -is [datetimeoffset] -or $Value -is [DateOnly] -or
    ($Value -is [string] -and $Value -match '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{7}(Z|[+-]\d{2}:\d{2})?$')
    $date = if ($isDate) { ConvertTo-UDGanttDate $Value }
    if (-not $date) { return ConvertTo-PSUComponentText $Value }
    if ($Iso -or $date.Length -eq 10) { return $date }
    $date.Substring(0, 16).Replace('T', ' ')
}
