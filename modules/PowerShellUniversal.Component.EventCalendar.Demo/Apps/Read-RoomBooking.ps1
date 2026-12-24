function Read-RoomBooking {
    <#
    .SYNOPSIS
        Checks a booking of the Rooms page that comes from the reader's browser.
    .DESCRIPTION
        Returns the booking's start, end and room, or the reason it is refused as text. -OnCreate and
        -OnChange in Showcase.ps1 load this file.
    .PARAMETER Data
        The $EventData of the handler, with start and end as text.
    .PARAMETER Room
        The id of the room to book. It comes from the browser, so it can be of any type; the check reads it as text.
    .PARAMETER Rooms
        The ids of the rooms that exist.
    .PARAMETER MaxHours
        The longest booking, in hours.
    .EXAMPLE
        Read-RoomBooking -Data $EventData -Room $EventData.resourceId -Rooms 'atlas', 'boreal' -MaxHours 10
    .OUTPUTS
        PSCustomObject with Start, End and Room, or a string with the reason.
    #>
    [CmdletBinding()]
    param([object]$Data, [object]$Room, [string[]]$Rooms, [int]$MaxHours)

    $start = [datetime]::MinValue
    $end = [datetime]::MinValue
    $culture = [cultureinfo]::InvariantCulture
    $roomId = [string]$Room
    if ($Rooms -notcontains $roomId) { return 'Pick a room for the booking.' }
    if (-not [datetime]::TryParse([string]$Data.start, $culture, 'None', [ref]$start) -or
        -not [datetime]::TryParse([string]$Data.end, $culture, 'None', [ref]$end)) { return 'The booking has no valid times.' }
    if ($end -le $start) { return 'A booking ends after it starts.' }
    if (($end - $start).TotalHours -gt $MaxHours) { return "A booking lasts at most $MaxHours hours." }
    [pscustomobject]@{ Start = $start; End = $end; Room = $roomId }
}
