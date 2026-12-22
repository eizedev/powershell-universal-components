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
| `-Zoom Auto \| Inside \| Slider \| Both \| None` | wheel/drag zoom, a slider, both or none; `Auto` (default): wheel/drag; line, bar, area, step and scatter charts add a slider on a time axis or above 60 categories. Some chart types have no zoom |
| `-ZoomAxis X \| Y \| Both` | zoom along the data (X) or the value axis (Y); with Both, Shift + wheel zooms Y |
| `-Brush` | select a range with the mouse (toolbox button) |
| `-Group <name>` | charts with the same group share tooltip, zoom and legend |
| `-NoToolbox`, `-NoExport`, `-NoFullscreen` | hide the toolbox, its CSV/Excel buttons or the full screen button |
| `-ExportColumns` | export columns in order, with `title`, `type` (text, number, integer, currency, percent, date, datetime, boolean) and `format` |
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

Pareto charts and `-Facet` cells fill some `-OnClick` keys their own way:

- `-Type pareto`: `dataIndex` is the rank, 0 for the largest bar, and `row` is the category's first
  row (with `-GroupBy`: of the category and group). A click on the cumulative share line sends its
  `value`, the share in percent, and no `row`.
- `-Facet`: `row` is the row behind the clicked item, so its `-Facet` column names the cell.
  `dataIndex` counts within the cell, `seriesIndex` across all cells, and `seriesName` is the same in
  every cell. The cells have no zoom and no range selection, so `-OnZoom` and `-OnSelect` do not fire.

`-EventColumns Name, Id` limits the rows in `$EventData` to the columns the script block needs, which
keeps messages small with wide rows.

`Get-UDElement -Id <id>` returns the chart's last events. It returns the id and these three, not the
chart's data:

- `.selected`: the last `-OnClick` `$EventData`, with its `row` (`-EventColumns` limits it).
- `.range`: the last `-OnSelect` range, without rows. It is `$null` after the reader removes the selection with a click.
- `.zoom`: the last `-OnZoom` `$EventData`.

Each one is `$null` until the reader has clicked, selected or zoomed.

### Click and range selection

--8<-- "examples/click-and-range-selection.md"

A click that filters a table on the same page:

```powershell
New-UDEChart -Data $byTeam -Type bar -X Team -Y Tickets -GroupBy Priority -Stacked -OnClick {
    $Session:Filter = @{ Team = $EventData.name; Priority = $EventData.seriesName }
    Sync-UDElement -Id 'ticket-table'
}
```

`$EventData` comes from the browser: see [Security and limits](security.md).
