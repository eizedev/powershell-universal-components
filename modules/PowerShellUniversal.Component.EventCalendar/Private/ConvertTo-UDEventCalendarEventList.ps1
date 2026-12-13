function ConvertTo-UDEventCalendarEventList {
    <#
    .SYNOPSIS
        The events for the browser: ConvertTo-UDEventCalendarData's output as it is, other rows converted
        with its default columns.
    .PARAMETER InputObject
        The events of -Events (New-UDEventCalendar, Set-UDEventCalendarData).
    .EXAMPLE
        ConvertTo-UDEventCalendarEventList -InputObject $rows
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject)
    $list = @($InputObject | Where-Object { $null -ne $_ })
    # ConvertTo-UDEventCalendarData returns the events as one array: taken as it is, not wrapped again
    if ($list.Count -and $list[0].PSObject.TypeNames -notcontains 'UDEventCalendar.Event') { $list = ConvertTo-UDEventCalendarData -InputObject $list }
    , $list
}
