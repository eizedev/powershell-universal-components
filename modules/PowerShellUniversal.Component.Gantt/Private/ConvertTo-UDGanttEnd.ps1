function ConvertTo-UDGanttEnd {
    <#
    .SYNOPSIS
        The end of a task as the chart takes it: the last day of whole days, else the moment it ends.
    .DESCRIPTION
        Midnight as the end means the whole last day where the start is a whole day, as in a date column of
        SQL, and the moment where the start has a time of day.
    .PARAMETER Value
        The end, a date or its text.
    .PARAMETER Start
        The task's start, from ConvertTo-UDGanttDate.
    .PARAMETER Exclusive
        The end is the first moment after the task: whole days end the day before.
    .EXAMPLE
        ConvertTo-UDGanttEnd -Value '2027-01-19T00:00:00' -Start '2027-01-18' -Exclusive    # 2027-01-18
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([AllowNull()][object]$Value, [Parameter(Mandatory)][AllowEmptyString()][string]$Start, [switch]$Exclusive)
    # a date without a time is a day also beside a start with one
    $isDay = $Value -is [DateOnly] -or "$Value".Trim() -match '^\d{4}-\d{2}-\d{2}$'
    $end = ConvertTo-UDGanttDate $Value -KeepTime:($Start.Length -gt 10 -and -not $isDay)
    if ($Exclusive -and "$end".Length -eq 10 -and $end -gt $Start.Substring(0, [math]::Min(10, $Start.Length))) {
        return [datetime]::ParseExact($end, 'yyyy-MM-dd', [cultureinfo]::InvariantCulture).AddDays(-1).ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
    }
    $end
}
