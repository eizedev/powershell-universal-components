---
hide:
  - toc
description: "Data of New-UDEventCalendar: events from SQL, REST and PowerShell objects, dates and time zones, the resource timeline, views and event types."
---

# Data and views

`ConvertTo-UDEventCalendarData` turns your rows into events. It takes a DataTable, objects (from
`Invoke-RestMethod` or `Import-Csv`), hashtables or a script block.

- Each mapping parameter (`-Id`, `-Title`, `-Start`, `-End`, `-AllDay`, `-Resource`, `-Type`,
  `-Subtitle`) names a column. Case does not matter.
- A mapping can also be a script block. It computes the value from the row in `$_`.
- Without a mapping, the command reads the column of the same name.
- Rows without an id or a start are left out with a warning.

`-Events` of `New-UDEventCalendar` also takes raw rows. It converts them with these default columns.

## Dates and time zones

Give dates as `DateTime` values or as ISO 8601 text (`2026-12-14T22:00`). The calendar leaves out rows
with other text. A date without a time is still a timed event, unless `-AllDay` marks it.

Where a date has a time zone decides how readers see it:

- A date with an offset (a local `DateTime`, a `DateTimeOffset`) is a moment. The calendar shows it
  in its `-TimeZone`. The default is the reader's time zone.
- A date without an offset is shown as written. Most SQL dates are like that.

`-TimeZone` takes `local`, `UTC`, an offset such as `+02:00`, or a zone name the browser knows, such as
`Europe/Berlin` or `CET`. An unknown name, such as a typo, shows local time without an error.

`Get-Date` returns a local `DateTime`. Dates built from it are moments, so a reader in another time
zone sees them shifted. For a time that means the same clock time everywhere, such as a meeting at
09:00, drop the zone:

```powershell
$today = [datetime]::SpecifyKind((Get-Date).Date, 'Unspecified')
```

The end of an all-day event is the day after its last day, as in iCalendar. A one-day holiday on
25 December ends on 26 December. Add one day to an inclusive end date from SQL.

## Resources and views

`-Resources` are the rows of the resource timeline. Pass objects with `Id`, `Title` and `Group`, a
DataTable, or plain names. Rows with the same `Group` show under one group row, which readers can fold.
An event belongs to the rows its `-Resource` column names: one id or several.
A short event is drawn wide enough to show the start of its title. An event it would cover moves a line
down, so the row gets taller.

- `-View` sets the view the calendar starts with.
- `-Views` sets the view buttons above the calendar: `ResourceTimelineDay`, `ResourceTimelineWeek`,
  `TimeGridDay`, `TimeGridWeek`, `DayGridMonth`, `ListWeek` and `ListMonth`. Without it, the calendar
  offers the timeline (when there are resources), week, month and list.
- `-Date` and `-FirstDay` set the first period shown.
- `-ScrollTime` sets the time the timeline, week and day scroll to. Without it, they scroll to the
  current time or to the first event of the range. The week and the day start an hour earlier.
- `-SlotDuration` sets the step of the time axis. The default is three hours on the week's timeline
  and one hour on the day's.
- `-Height`: a taller calendar shows more events per day in the month. The default height has room for
  three, or for two in a month of six weeks and on a phone. A lower calendar scrolls, so two always fit.
- `-Locale` sets the formats, such as `de-DE`. The default is the browser's. `-DateLocale` overrides it
  for the dates, times and names of weekdays and months on screen, `-NumberLocale` for the list
  separator of the CSV export. The texts stay English. `-Labels` changes those of the controls.

## Types

`-Types` lists the event types in their order, each with a label: `[ordered]@{ patch = 'Patch window' }`.
Type n takes colour n of twelve calm colours that work in light and dark ([Themes](themes.md)).
Without `-Types`, the types of the events count, in the order they appear. With `-LoadEvents`, give
`-Types`. `-TypeFilter` adds one toggle per type.

## Who is away or on call this month?

--8<-- "examples/who-is-away-or-on-call-this-month.md"

Next: [Detail panel and export](panel.md).
