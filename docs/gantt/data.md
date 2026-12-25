---
hide:
  - toc
description: "Data of New-UDGantt: tasks from SQL, REST and PowerShell objects, dates, phases and milestones, dependencies, table columns, time scales, markers, new data, Get-UDElement and the roadmap."
---

# Data and views

`ConvertTo-UDGanttData` turns your rows into tasks. It takes a DataTable, objects (from
`Invoke-RestMethod` or `Import-Csv`), hashtables or a script block.

- Each mapping parameter (`-Id`, `-Title`, `-Start`, `-End`, `-Parent`, `-Progress`, `-Type`, `-Kind`,
  `-DependsOn`, `-HasChildren`) names a column. Case does not matter.
- A mapping can also be a script block. It computes the value from the row in `$_`. A `DateTime` of the row is
  ISO 8601 text in `$_`: write `[datetime]$_.Due` to compare or format it.
- Without a mapping, the command reads the column of the same name.
- The tasks come back one by one. You can filter and sort them, but keep the objects: `Select-Object -Property`
  makes others, which lose their fields and details.

`-Tasks` of `New-UDGantt` also takes raw rows. It converts them with these default columns. It takes several
lists as well (`-Tasks $servers, $clients`): an id must be unique over all of them.

The command warns once for each kind of problem, with the number of rows: a missing id, an id that comes
twice, a start or an end that is no date, an end before its start, a progress that is no number or lies
outside 0 to 100, and an unknown `-Kind`. It names a column you named that no row has.
`New-UDGantt` warns about phases without dates, dependencies on tasks it does not have, unknown parents, and
columns no task has.

"No value" is `$null` in the tasks of `ConvertTo-UDGanttData`, in `$EventData` and from `Get-UDElement`: the
`end` of a milestone, and the `progress` of a phase that has none of its own. The [JSON export](export.md) has
`null` for a milestone's `end` and `progress`, and gives a phase the progress the reader sees.

## Dates

- Give the dates of the rows as `DateTime` or `DateOnly` values or as ISO 8601 text (`2026-12-14` or `2026-12-14T22:00`).
- Dates are shown as written, so every reader sees the same day. An offset in a text is dropped, not applied.
- `Invoke-RestMethod` and `ConvertFrom-Json` turn a text with an offset into the server's time before the module
  sees it. On a server in UTC, `2026-12-14T00:00:00+01:00` becomes 23:00 on the 13th. Keep the text with
  `ConvertFrom-Json -DateKind String` (PowerShell 7.5 or later):
  `(Invoke-WebRequest $uri).Content | ConvertFrom-Json -DateKind String`.
  In PowerShell 7.4, convert to the time zone of the plan:
  `-Start { [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([datetimeoffset]$_.Start, 'Europe/Berlin') }`, and `-End` the same way.
- A date without a time is a whole day. The end is the last day of the task: a task from the 14th to the
  16th lasts three days.
- `-ExclusiveEnd` is for ends that name the first moment after the task, as iCalendar does.
- Tasks with times of day also get the scale Hour.
- Leave a date empty when there is none. The time scale would cover a date such as 9999-12-31. The command warns
  about years before 1901 and after 2199. The years before 100 count as no date.
- Times have no time zone. A time that does not exist where the reader is, in the hour the clocks skip in
  spring, shows an hour later.

## Phases, tasks and milestones

| Row | Shows as |
| --- | --- |
| other rows name it in `-Parent` | a phase: a filled bar over its tasks, with their dates |
| a start and an end | a task |
| a start only | a milestone |

`-Kind` with `summary`, `task` or `milestone` decides it yourself. A phase without a `-Progress` shows
that of its tasks, weighted by their length. Phases can stand in phases.

A phase without a start takes its dates from the tasks below it. Without a dated task there it is left out, and
a warning names its id. When a reader takes its last task away, it keeps its dates until you send the tasks
again. A phase that [loads its tasks on demand](#large-plans) needs a start and an end of its own. When you
convert phases without their tasks, in a list of their own, give those without a start the `-Kind` `summary`.

## Dependencies

`-DependsOn` names the ids a task waits for: several values, or one text with commas. For the other three
kinds, give rows to `-Links` of `New-UDGantt`:

```powershell
$links = [pscustomobject]@{ Source = 'install'; Target = 'monitor'; Type = 'StartToStart' }
New-UDGantt -Tasks $tasks -Links $links
```

`Type` is `FinishToStart` (the default), `StartToStart`, `FinishToFinish` or `StartToFinish`. The same dependency in
both counts once.

- A task whose dates do not fit its dependencies gets a warning sign on its bar and in the table. The panel
  and the tooltip say what does not fit. The chart never moves other tasks by itself.
- An id without a task is left out with a warning, unless the task may load later (`-LoadTasks`,
  `-LoadChildren`).

## Types

`-Types` lists the task types in their order, each with a label: `[ordered]@{ work = 'Work'; test = 'Test' }`.
Type n takes colour n of twelve ([Themes](themes.md)). Without `-Types`, the types of the tasks count, in
the order they appear, so a type can change its colour when the data changes. Name them when tasks load on
demand. `-TypeFilter` adds one
toggle per type.

## Columns

`-Columns` names the columns of the table: `title`, `start`, `end`, `days`, `progress`, `type`, and every
column you pass on with `-Fields` of `ConvertTo-UDGanttData`. A dictionary sets label, width, alignment
and format:

```powershell
$tasks = Get-Step | ConvertTo-UDGanttData -Fields Owner, Cost
New-UDGantt -Tasks $tasks -Columns ([ordered]@{
    title = @{ label = 'Step'; width = 260 }
    owner = 'Owner'
    cost  = @{ label = 'Cost'; align = 'end'; format = 'currency:EUR' }
})
```

The formats are those of the charts ([Formats](../echarts/formats.md)). A date without a format looks like the
chart's own dates, and the search finds it as `2027-02-01`. A click on a column's head sorts, and the
third click brings the order of the plan back. `-ColumnMenu` lets readers show and hide columns with a right-click on the head.

## Time scale

- `-Scale` sets the first scale: `Year`, `Quarter`, `Month`, `Week`, `Day` or `Hour`. Without it, the
  chart takes the finest one that shows the whole plan. A plan that fits fills the width. Readers zoom with the buttons, or with Ctrl and
  the mouse wheel. `-NoZoom` switches both off.
- A very long plan has no fine scales: hours up to about 11 years, days up to about 270.
- `-Start` and `-End` set the first and last date of the chart. `-Date` is the date it scrolls to first;
  the default is today.
- A line marks today (`-NoToday` leaves it out). `-Markers` adds lines with a text:
  `@{ '2026-12-18' = 'Change freeze' }`. The names stand under the chart.
- Weeks start on Monday and carry their ISO 8601 number.
- `-HighlightWeekend` and `-Holidays` shade days in the scales Day and Hour. The names of holidays stand
  under the chart: `@{ '2026-12-25' = 'Christmas Day' }`.

## New data from PowerShell

`Set-UDGanttData -Id <id> -Tasks $tasks` replaces the tasks, `-Links` the dependencies and `-Markers` the
marked dates. The reader's view, scale, search, selection and opened phases stay. An open phase whose tasks
load on demand loads them again. With `-LoadTasks`, `-Reload` asks the script again:

```powershell
New-UDGantt -Id 'plan' -LoadTasks {
    $ErrorActionPreference = 'Stop'    # see When a script fails, on the page Events
    Get-Step | ConvertTo-UDGanttData
}
New-UDButton -Text 'Refresh' -OnClick { Set-UDGanttData -Id 'plan' -Reload }
```

## The reader's state: Get-UDElement

`Get-UDElement -Id <id>` returns what the reader sees:

| Key | Value |
| --- | --- |
| `view` | `plan` or `roadmap` |
| `scale` | `year`, `quarter`, `month`, `week`, `day` or `hour` |
| `selected` | the selected task, or `$null` |
| `search` | the search text |
| `hiddenTypes` | the types switched off |
| `enlarged`, `panelCollapsed` | whether Enlarge is on and the panel collapsed |

PSU mounts a component again when the app's theme switches and when a modal opens. The chart keeps the
reader's state across that, also an open form and a change that is being saved.

## The roadmap

The roadmap shows the first level of the plan; `-RoadmapDepth 2` shows two. It is for reading: changes are
made in the plan. Readers switch between both, unless `-Views` names only one. `-View` sets the first.
Beside the plan, the roadmap's table holds only the title. With `-Views Roadmap` alone it holds `-Columns`.

### What is planned for the next quarters?

--8<-- "examples/what-is-planned-for-the-next-quarters.md"

## Large plans

`-Collapsed` starts with closed phases. For thousands of tasks, load the phases first and the rest when a
reader opens one. Mark such a row with `HasChildren`:

```powershell
$phases = Get-Phase | ConvertTo-UDGanttData -HasChildren { $true }
New-UDGantt -Tasks $phases -LoadChildren {
    $ErrorActionPreference = 'Stop'
    if (-not (Test-StepAccess -Id $EventData.id)) { return }    # your own check, see Security
    Get-Step -Phase $EventData.id | ConvertTo-UDGanttData
}
```

The search and the type filter know only the tasks that were loaded, and so does the [export](export.md). The
chart says so while there are phases nobody opened.
`-LoadTasks` loads the first tasks the same way, in place of `-Tasks`.

### Phases that load on demand

When readers [edit](events.md) such a plan, the chart does not know the tasks of a phase that nobody opened:

- A dependency on a task in such a phase shows once the phase is open.
- `notLoaded` holds the ids of such phases when one is deleted or copied, itself included. `children` cannot
  name their tasks: find them in your store.
- The question before a delete says that these tasks go too.
- Such a phase, or one with such a phase below it, cannot be moved to other dates until it is open: its
  tasks would stay behind. No task can be put into a phase before it was open. The chart says which one to open.
  Such a phase keeps its kind as well.

Next: [Detail panel](panel.md).
