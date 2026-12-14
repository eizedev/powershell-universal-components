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
    # events of ConvertTo-UDEventCalendarData are taken as they are, every other row is converted
    $isEvent = { $_.PSObject.TypeNames -contains 'UDEventCalendar.Event' }
    $others = @($list | Where-Object { -not (& $isEvent) })
    if (-not $others.Count) { return , $list }
    $converted = ConvertTo-UDEventCalendarData -InputObject $others
    , ([object[]]@($list | Where-Object $isEvent) + $converted)
}
