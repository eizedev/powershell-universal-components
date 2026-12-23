function ConvertTo-UDEventCalendarData {
    <#
    .SYNOPSIS
        Turns rows from SQL, REST or PowerShell into events for New-UDEventCalendar.
    .DESCRIPTION
        Accepts a DataTable, objects (Invoke-RestMethod, Select-Object, Import-Csv), hashtables or a
        script block returning them. Each mapping parameter names a column, matched without regard to
        case, or is a script block that computes the value from the row ($_). Dates go to the browser as
        ISO 8601 text: a date with an offset (a local DateTime, a DateTimeOffset) is a moment the calendar
        shows in its -TimeZone, a date without one (most SQL dates) is shown as written.

        -Details builds the detail panel of each event from a dictionary ([ordered] keeps the order):
        each key is a label, each value a block - text, a list (several values), links
        (New-UDEventCalendarLink), a small table (New-UDEventCalendarTable) or run history bars
        (New-UDEventCalendarHistory). Only data goes to the browser, never markup or code. A value the
        panel cannot show (a hashtable, a script block, an object without text of its own, text beside
        links under one key) is left out with a warning; a link the panel would not open shows as text,
        also with a warning. The search of the calendar covers the title,
        the subtitle, the type's label and every text of the details.

        Rows without an id or a start are left out with a warning, and so are rows whose start is neither
        a date nor ISO 8601 text (2026-12-14, 2026-12-14T22:00): the calendar could not place them. An end
        of that kind is dropped with a warning, and the event keeps its start.
    .PARAMETER InputObject
        The rows, or a script block returning them.
    .PARAMETER Id
        Unique id of an event. Default: the column Id.
    .PARAMETER Title
        Title. Default: the column Title.
    .PARAMETER Start
        Start. Default: the column Start.
    .PARAMETER End
        End. Default: the column End.
    .PARAMETER AllDay
        $true for an event of whole days. Default: the column AllDay.
    .PARAMETER Resource
        The id of the resource row (New-UDEventCalendar -Resources) the event belongs to, or several.
        Default: the column Resource.
    .PARAMETER Type
        The event's type, which gives its colour and the type filter. Default: the column Type.
    .PARAMETER Subtitle
        A second line under the title in the grid (e.g. "4 machines"). Default: the column Subtitle.
    .PARAMETER Details
        A script block that returns the detail panel's dictionary for the row in $_.
    .EXAMPLE
        $events = Invoke-Sqlcmd -Query 'SELECT * FROM PatchWindows' | ConvertTo-UDEventCalendarData -Title Name -Start Begins -End Ends -Resource Ring -Type { 'patch' } -Details {
            [ordered]@{
                Ticket   = New-UDEventCalendarLink -Text $_.Change -Url "/ops/changes/$([uri]::EscapeDataString($_.Change))"
                Owner    = $_.Owner
                Machines = $_.Servers -split ',' | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
            }
        }
    .OUTPUTS
        System.Management.Automation.PSCustomObject[] (type name UDEventCalendar.Event)
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param(
        [Parameter(Mandatory, ValueFromPipeline)][AllowNull()][object]$InputObject,
        [object]$Id = 'Id',
        [object]$Title = 'Title',
        [object]$Start = 'Start',
        [object]$End = 'End',
        [object]$AllDay = 'AllDay',
        [object]$Resource = 'Resource',
        [object]$Type = 'Type',
        [object]$Subtitle = 'Subtitle',
        [scriptblock]$Details
    )
    begin { $collected = [System.Collections.Generic.List[object]]::new() }
    process {
        # a DataTable or a script block arrives whole, an array passed to -InputObject too; objects from the
        # pipeline one by one
        if ($InputObject -is [System.Data.DataTable] -or $InputObject -is [System.Data.DataView] -or $InputObject -is [scriptblock]) {
            $collected.AddRange([object[]](ConvertTo-PSUComponentData -InputObject $InputObject))
        }
        elseif ($InputObject -is [System.Collections.IList]) { $collected.AddRange([object[]]@($InputObject)) }
        elseif ($null -ne $InputObject) { $collected.Add($InputObject) }
    }
    end {
        # rows of a DataTable were converted above; converting them again changes nothing
        $rows = ConvertTo-PSUComponentData -InputObject $collected.ToArray()
        $skipped = 0
        # what the browser can place (events.js isoDate); dates arrive here as ISO text already
        $iso = '^\d{4}-\d{2}-\d{2}'
        $badStart = 0
        $badEnd = 0
        $unshown = [System.Collections.Generic.SortedSet[string]]::new()
        $unlinked = [System.Collections.Generic.SortedSet[string]]::new()
        $events = foreach ($row in $rows) {
            $eventId = Get-UDEventCalendarField -Row $row -Map $Id
            $eventStart = Get-UDEventCalendarField -Row $row -Map $Start
            if ($null -eq $eventId -or '' -eq $eventId -or -not $eventStart) { $skipped++; continue }
            if ("$eventStart" -notmatch $iso) { $badStart++; continue }
            $eventEnd = Get-UDEventCalendarField -Row $row -Map $End
            if ($null -ne $eventEnd -and '' -ne $eventEnd -and "$eventEnd" -notmatch $iso) { $badEnd++; $eventEnd = $null }
            $resources = @(Get-UDEventCalendarField -Row $row -Map $Resource | Where-Object { $null -ne $_ -and '' -ne $_ } | ForEach-Object { [string]$_ })
            $item = [ordered]@{
                PSTypeName  = 'UDEventCalendar.Event'
                id          = [string]$eventId
                title       = [string](Get-UDEventCalendarField -Row $row -Map $Title)
                start       = $eventStart
                end         = $eventEnd
                allDay      = (Get-UDEventCalendarField -Row $row -Map $AllDay) -eq $true
                resourceIds = $resources
                type        = [string](Get-UDEventCalendarField -Row $row -Map $Type)
                subtitle    = [string](Get-UDEventCalendarField -Row $row -Map $Subtitle)
                details     = @()
            }
            if ($Details) { $item.details = ConvertTo-UDEventCalendarBlock -Details (ForEach-Object -InputObject $row -Process $Details) -Unshown $unshown -Unlinked $unlinked }
            [pscustomobject]$item
        }
        if ($skipped) { Write-Warning ('ConvertTo-UDEventCalendarData: {0} row(s) without an id or a start left out.' -f $skipped) }
        if ($badStart) { Write-Warning ('ConvertTo-UDEventCalendarData: {0} row(s) left out whose start is neither a date nor ISO 8601 text (2026-12-14T22:00).' -f $badStart) }
        if ($badEnd) { Write-Warning ('ConvertTo-UDEventCalendarData: {0} end(s) dropped that are neither a date nor ISO 8601 text; those events keep their start.' -f $badEnd) }
        if ($unshown.Count) {
            Write-Warning ('ConvertTo-UDEventCalendarData: -Details values left out that the panel cannot show (a hashtable, a script block, an object without text of its own, or text beside links), under: {0}. Give text, numbers or dates, or New-UDEventCalendarLink, -Table or -History; text beside links needs a key of its own.' -f ($unshown -join ', '))
        }
        if ($unlinked.Count) {
            Write-Warning ('ConvertTo-UDEventCalendarData: links in -Details shown as text, because their target is not one the panel opens, under: {0}. Give an app path such as /ops/changes/1, an http(s) address or mailto:, without control characters, or an -Action.' -f ($unlinked -join ', '))
        }
        , @($events)
    }
}
