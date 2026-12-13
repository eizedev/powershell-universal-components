---
description: "New-UDEventCalendar - a planning calendar in PSU apps: resource timeline, week, month and list, a detail panel per event, search, type filter and export, fed from SQL, REST and PowerShell objects."
---

# Event calendar

`New-UDEventCalendar` puts [EventCalendar](https://github.com/vkurko/calendar) into PSU apps: a
planning calendar with a resource timeline (one row per server, ring, person or room), a week, a
month and a list. A click on an event opens a detail panel with the fields, links, tables and run
history you give it. Readers search, switch event types off and export what they see as JSON, CSV,
XLSX or ICS.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar
```

In the PowerShell Gallery: [PowerShellUniversal.Component.EventCalendar](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar).

## A week of maintenance windows

```powershell
$rings = @(
    [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Broad'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'backup'; Title = 'Backup jobs'; Group = 'Backup' }
)
$events = Invoke-Sqlcmd -Query 'SELECT * FROM MaintenanceWindows' |
    ConvertTo-UDEventCalendarData -Id WindowId -Title Name -Start Begins -End Ends -Resource Ring -Type Kind -Details {
        [ordered]@{
            Ticket   = New-UDEventCalendarLink -Text $_.Change -Url "/ops/changes/$($_.Change)"
            Owner    = $_.Owner
            Machines = $_.Servers -split ',' | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
        }
    }
New-UDEventCalendar -Events $events -Resources $rings -View ResourceTimelineWeek `
    -Types ([ordered]@{ patch = 'Patch window'; backup = 'Backup' }) -Search -TypeFilter -Export Csv, Ics
```

## Data

`ConvertTo-UDEventCalendarData` takes a DataTable, objects (`Invoke-RestMethod`, `Import-Csv`),
hashtables or a script block. Each mapping parameter (`-Id`, `-Title`, `-Start`, `-End`, `-AllDay`,
`-Resource`, `-Type`, `-Subtitle`) names a column, matched without regard to case, or is a script block
that computes the value from the row in `$_`. Without a mapping it reads the column of the same name.
Rows without an id or a start are left out with a warning. `-Events` of `New-UDEventCalendar` also
takes raw rows and converts them with these default columns.

Dates are `DateTime` values or ISO 8601 text (`2026-12-14T22:00`); the calendar leaves out rows with
other text. A date without a time is still a timed event unless `-AllDay` says so. A date with an offset (a local `DateTime`, a `DateTimeOffset`) is a moment, shown in the
calendar's `-TimeZone` (default: the reader's). A date without one, as most SQL dates come, is shown as
written. `-TimeZone` takes `local`, `UTC`, an offset such as `+02:00` or an IANA name such as
`Europe/Berlin`.

## Resources and views

`-Resources` are the rows of the resource timeline: objects with `Id`, `Title` and `Group`, a
DataTable, or plain names. Rows with the same `Group` show under one group row that readers fold.
An event belongs to the rows its `-Resource` column names (one id or several).

`-View` sets the view to start with; `-Views` the switch above the calendar: `ResourceTimelineDay`,
`ResourceTimelineWeek`, `TimeGridDay`, `TimeGridWeek`, `DayGridMonth`, `ListWeek`, `ListMonth`. Without
`-Views` the calendar offers the timeline (when there are resources), week, month and list. The week's
timeline steps in three hours (`-SlotDuration`); `-Date`, `-FirstDay` and `-ScrollTime` set where it
starts. `-Locale` sets the date and time format, `-Labels` the words of the calendar's own controls.

## Types

`-Types` lists the event types in their order with a label each: `[ordered]@{ patch = 'Patch window' }`.
Type n takes colour n of twelve calm colours that work in light and dark ([Themes](themes.md)). Without
`-Types` the types of the events count, in the order they appear (with `-LoadEvents`, give `-Types`). `-TypeFilter` adds one toggle per
type.

## The detail panel

A click on an event opens the panel beside the calendar, or below it in a narrow container. It shows
the type, title, time, subtitle and the event's details. `-Details` of `ConvertTo-UDEventCalendarData`
returns a dictionary per row; each key is a label, each value one block:

| Value | Shows as |
| --- | --- |
| text, a number, a date | a field (up to 80 characters) or a paragraph |
| several values | a numbered list |
| `New-UDEventCalendarLink` (one or more) | links: app paths open in the app, `http(s)` in a new tab, `-Action` calls `-OnAction` |
| `New-UDEventCalendarTable` | a small table of a few rows |
| `New-UDEventCalendarHistory` | run history bars against a planned duration, slow and failed runs marked |

The panel shows data only, never markup or code. `-Actions` adds buttons for every event, `-OnDelete`
a Delete button. For live data or real PSU components in the panel, see
[-DetailContent](events.md#psu-components-in-the-panel). `-NoPanel` leaves the panel out.

## Search and export

`-Search` adds a search field over the title, the subtitle, the type and every text of the details.
`-Export` adds buttons for `Json`, `Csv`, `Xlsx` and `Ics`: they export the events the reader sees
(the visible range, with search and type filter), built in the browser. CSV follows `-Locale` for its
separator. ICS writes times in UTC and all-day events as dates, for Outlook, Google and other calendars.

Next: [Events and updates](events.md), [Themes](themes.md), [Reference](reference.md).
