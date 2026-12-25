function Set-UDEventCalendarData {
    <#
    .SYNOPSIS
        Sends new events or resources to a calendar on the page, or makes it load its range again.
    .DESCRIPTION
        For a script that saved a change from -OnChange, -OnCreate or -OnDelete and sends the stored
        state back, or for live updates from New-UDDynamic or a schedule. -Events replaces the events
        (the output of ConvertTo-UDEventCalendarData, or rows with its default columns); a calendar with
        -LoadEvents takes -Reload instead and asks its endpoint again. The reader's view, date, search
        and filter stay.
    .PARAMETER Id
        The calendar's -Id.
    .PARAMETER Events
        The new events.
    .PARAMETER Resources
        The new rows of the resource timeline.
    .PARAMETER Reload
        Makes a calendar with -LoadEvents load the visible range again.
    .EXAMPLE
        New-UDEventCalendar -Id 'rooms' -Events (Get-Booking | ConvertTo-UDEventCalendarData) -OnCreate {
            if (-not (Test-RoomAccess -Room $EventData.resourceId)) { return }    # your own check: $EventData comes from the browser
            Add-Booking -Start $EventData.start -End $EventData.end -Room $EventData.resourceId
            Set-UDEventCalendarData -Id 'rooms' -Events (Get-Booking | ConvertTo-UDEventCalendarData)
        }
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [AllowNull()][object]$Events,
        [AllowNull()][object]$Resources,
        [switch]$Reload
    )
    $properties = @{}
    if ($PSBoundParameters.ContainsKey('Events')) { $properties.events = ConvertTo-UDEventCalendarEventList -InputObject $Events }
    if ($PSBoundParameters.ContainsKey('Resources')) { $properties.resources = ConvertTo-UDEventCalendarResource -InputObject $Resources }
    # a new value each time, so the calendar loads again however often it renders
    if ($Reload) { $properties.reload = [guid]::NewGuid().ToString() }
    if (-not $properties.Count) { throw [System.ArgumentException]::new('Give -Events, -Resources or -Reload.') }
    if ($PSCmdlet.ShouldProcess($Id, 'Set calendar data')) {
        Set-UDElement -Id $Id -Properties $properties
    }
}
