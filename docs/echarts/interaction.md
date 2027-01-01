---
description: "Interaction with New-UDEChart: tooltips, zoom, the toolbox with export and full screen, and the click, selection and zoom events that run PowerShell or filter other elements."
---

# Interaction and events

On by default: tooltips (the element under the pointer, or every series at an axis position; see
[Which items the tooltip shows](labels.md#which-items-the-tooltip-shows)), hover highlighting, legend
toggles, zoom with the mouse wheel, and a toolbox with box zoom, line/bar/stack switch, restore, PNG, CSV, Excel and full screen (the chart alone on the
whole screen, zoom and selection kept; Esc returns; not offered where the browser cannot do it, for example
iPhone Safari).

| Parameter | Effect |
| --- | --- |
| `-Zoom Auto \| Inside \| Slider \| Both \| None` | wheel/drag zoom, a slider, both or none; `Auto` (default): wheel/drag, plus a slider where there is much to scroll, such as a time axis, more than 60 categories or a candlestick chart. Not every chart type zooms |
| `-ZoomAxis X \| Y \| Both` | zoom along the data (X) or the value axis (Y); with Both, Shift + wheel zooms Y |
| `-Brush` | select a range with the mouse (toolbox button) |
| `-Group <name>` | charts with the same group share tooltip, zoom and legend |
| `-NoToolbar` (also `-NoToolbox`), `-NoExport`, `-NoFullscreen` | hide the toolbox, its CSV/Excel buttons or the full screen button |
| `-ExportColumns` | export columns in order, with `title`, `type` (text, number, integer, currency, percent, date, datetime, boolean) and `format`. Without a type, the first value of the column decides, and what does not fit stays text |
| `-ExportFileName` | the file name of CSV, Excel and PNG exports |

## Events

Events run a script block on the server; `$EventData` holds what happened. On this page the chart
shows the `$EventData` it would send instead.

| Event | `$EventData` |
| --- | --- |
| `-OnClick` | `seriesName`, `seriesIndex`, `dataIndex`, `name`, `value`, `row` (the clicked data row). `name` is the category or item name; on a time or value axis it is empty, so take the x from `row` |
| `-OnSelect` | `from`, `to` (ISO dates on a time axis, category names on a category axis); rows of a parallel selection |
| `-OnZoom` | `from`, `to`, `start`, `end` |
| `-OnLegendChange` | `name`, `selected` |

Some charts fill `-OnClick` keys their own way:

- `-Type pareto`: `dataIndex` is the rank, 0 for the largest bar, and `row` is the category's first
  row (with `-GroupBy`: of the category and group). A click on the cumulative share line sends its
  `value`, the share in percent, and no `row`.
- `-Type gantt`: `value` holds the name of the lane, the start, the end and the label. Start and end are
  milliseconds since 1970, so take the times from `row`. The same goes for the time of `-Type events` with a line per lane.
- `-Facet`: `row` is the row behind the clicked item, so its `-Facet` column names the cell.
  `dataIndex` counts within the cell, `seriesIndex` across all cells, and `seriesName` is the same in
  every cell. The cells have no zoom and no range selection, so `-OnZoom` and `-OnSelect` do not fire.

`-EventColumns Name, Id` limits the rows in `$EventData` to the columns the script block needs, which
keeps messages small with wide rows.

`Get-UDElement -Id <id>` returns the chart's last events. It returns the id and these three, not the
chart's data:

- `.selected`: the last `-OnClick` `$EventData`, with its `row` (`-EventColumns` limits it).
- `.range`: the last `-OnSelect` range, without rows. It is `$null` after the reader removes the selection with a click.
  A parallel chart shows all lines again when a window opens, and its range is `$null` then.
- `.zoom`: the last `-OnZoom` `$EventData`.

Each one is `$null` until the reader has clicked, selected or zoomed. Restore in the toolbox
sets `.range` and `.zoom` back to `$null`. It does not run `-OnZoom` or `-OnSelect`.

### Click and range selection

--8<-- "examples/click-and-range-selection.md"

A click that filters a table on the same page:

```powershell
New-UDEChart -Data $byTeam -Type bar -X Team -Y Tickets -GroupBy Priority -Stacked -OnClick {
    $Session:Filter = @{ Team = $EventData.name; Priority = $EventData.seriesName }
    Sync-UDElement -Id 'ticket-table'
}
```

A selected range that filters a table. The reader clicks the selection button of the toolbox and drags across
the days; the table below then shows only their tickets. A click on the chart shows all of them again:

```powershell
$tickets = 0..59 | ForEach-Object { [pscustomobject]@{ Opened = (Get-Date).Date.AddDays(-($_ % 14)); Title = "Ticket $_" } } | Sort-Object Opened
$perDay = $tickets | Group-Object { $_.Opened.ToString('yyyy-MM-dd') } | ForEach-Object { [pscustomobject]@{ Day = $_.Group[0].Opened; Tickets = $_.Count } }

New-UDEChart -Data $perDay -Type bar -X Day -Y Tickets -Brush -OnSelect {
    $Session:Range = $EventData
    Sync-UDElement -Id 'tickets-of-range'
}
New-UDDynamic -Id 'tickets-of-range' -Content {
    $rows = $tickets
    if ($Session:Range.from) {
        # a time axis sends the two ends in UTC
        $from = ([datetime]$Session:Range.from).ToLocalTime()
        $to = ([datetime]$Session:Range.to).ToLocalTime()
        $rows = $tickets | Where-Object { $_.Opened -ge $from -and $_.Opened -le $to }
    }
    New-UDTable -Data @($rows | Select-Object @{ n = 'Opened'; e = { $_.Opened.ToString('d MMM') } }, Title)
}
```

A click on a job of a gantt chart that opens a window with its last runs:

```powershell
New-UDEChart -Data $jobs -Type gantt -X Server -Start Start -End End -GroupBy Result -Value Job -OnClick {
    # the click comes from the browser: take the job from the server's own list
    $job = $jobs | Where-Object { $_.Server -eq $EventData.row.Server -and $_.Job -eq $EventData.row.Job } | Select-Object -First 1
    if (-not $job) { return }
    $runs = Get-BackupRun -Server $job.Server -Job $job.Job   # your own command, one row per night
    Show-UDModal -FullWidth -MaxWidth md -Header { New-UDTypography -Text "$($job.Server): $($job.Job)" } -Content {
        New-UDEChart -Data $runs -Type bar -X Night -Y Minutes -MarkLine average -MarkPoint max, min -Trend Linear
    }
}
```

![ECharts in the light theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](../assets/images/screenshot-job-details-light.png#only-light)
![ECharts in the dark theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](../assets/images/screenshot-job-details-dark.png#only-dark)

The picture shows the whole app, which also names the result and the unit, with generated data:
[examples/highlights.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/examples/highlights.ps1).

`$EventData` comes from the browser: see [Security and limits](security.md).
