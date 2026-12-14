---
hide:
  - toc
description: "Data of New-UDEventCalendar: events from SQL, REST and PowerShell objects, dates and time zones, the resource timeline, views and event types."
---

# Data and views

`ConvertTo-UDEventCalendarData` takes a DataTable, objects (`Invoke-RestMethod`, `Import-Csv`),
hashtables or a script block. Each mapping parameter (`-Id`, `-Title`, `-Start`, `-End`, `-AllDay`,
`-Resource`, `-Type`, `-Subtitle`) names a column, matched without regard to case, or is a script block
that computes the value from the row in `$_`. Without a mapping it reads the column of the same name.
Rows without an id or a start are left out with a warning. `-Events` of `New-UDEventCalendar` also
takes raw rows and converts them with these default columns.

Dates are `DateTime` values or ISO 8601 text (`2026-12-14T22:00`); the calendar leaves out rows with
other text. A date without a time is still a timed event unless `-AllDay` says so. A date with an
offset (a local `DateTime`, a `DateTimeOffset`) is a moment, shown in the calendar's `-TimeZone`
(default: the reader's). A date without one, as most SQL dates come, is shown as
written. `-TimeZone` takes `local`, `UTC`, an offset such as `+02:00` or a zone name the browser
knows, such as `Europe/Berlin` or `CET`. A name it does not know, such as a typo, shows local time
without an error.

`Get-Date` returns a local `DateTime`, so dates built from it are moments: a reader in another time
zone sees them shifted. For times that mean the same clock time everywhere, such as a meeting at
09:00, drop the zone:

```powershell
$today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
```

The end of an all-day event is the day after its last day (`End` of a one-day holiday on 25 December
is 26 December), as in iCalendar. Add one day to an inclusive end date from SQL.

## Resources and views

`-Resources` are the rows of the resource timeline: objects with `Id`, `Title` and `Group`, a
DataTable, or plain names. Rows with the same `Group` show under one group row that readers fold.
An event belongs to the rows its `-Resource` column names (one id or several).

`-View` sets the view to start with; `-Views` the switch above the calendar: `ResourceTimelineDay`,
`ResourceTimelineWeek`, `TimeGridDay`, `TimeGridWeek`, `DayGridMonth`, `ListWeek`, `ListMonth`. Without
`-Views` the calendar offers the timeline (when there are resources), week, month and list. The week's
timeline steps in three hours and the day's in one (`-SlotDuration`); `-Date`, `-FirstDay` and `-ScrollTime` set where it
starts. Without `-ScrollTime` the timeline opens at the current time, or at the range's first event; the week and the day open an hour before either. `-Locale` sets the date and time format, `-Labels` the words of the calendar's own controls.

## Types

`-Types` lists the event types in their order with a label each: `[ordered]@{ patch = 'Patch window' }`.
Type n takes colour n of twelve calm colours that work in light and dark ([Themes](themes.md)). Without
`-Types` the types of the events count, in the order they appear (with `-LoadEvents`, give `-Types`).
`-TypeFilter` adds one toggle per type.

--8<-- "examples/all-day-events-on-a-month.md"

Next: [Detail panel and export](panel.md).
