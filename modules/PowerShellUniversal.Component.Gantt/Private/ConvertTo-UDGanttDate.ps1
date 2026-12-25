function ConvertTo-UDGanttDate {
    <#
    .SYNOPSIS
        A date as the chart takes it: yyyy-MM-dd for a whole day, else yyyy-MM-ddTHH:mm:ss; nothing when it is none.
    .DESCRIPTION
        Takes a date or ISO 8601 text and keeps its digits: a plan shows the dates as they were written,
        so an offset is dropped, not applied. Midnight counts as the whole day unless -KeepTime is given.
        The years before 100 count as no date: they come from an empty [datetime].
    .PARAMETER Value
        The date, or its text.
    .PARAMETER KeepTime
        Writes the time also where it is midnight.
    .EXAMPLE
        ConvertTo-UDGanttDate '2027-01-18T00:00:00.0000000+01:00'    # 2027-01-18
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Value, [switch]$KeepTime)
    if ($Value -is [DateOnly]) { $Value = $Value.ToString('o', [cultureinfo]::InvariantCulture) }
    elseif ($Value -is [datetime] -or $Value -is [datetimeoffset]) { $Value = $Value.ToString('s', [cultureinfo]::InvariantCulture) }
    if ("$Value".Trim() -notmatch '^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?.*)?$') { return }
    $text = '{0}T{1}{2}' -f $Matches[1], ($Matches[2] ? $Matches[2] : '00:00'), ($Matches[3] ? $Matches[3] : ':00')
    $date = [datetime]::MinValue
    if (-not [datetime]::TryParseExact($text, 's', [cultureinfo]::InvariantCulture, 'None', [ref]$date) -or $date.Year -lt 100) { return }
    if ($KeepTime -or $date.TimeOfDay.Ticks) { return $text }
    $text.Substring(0, 10)
}
