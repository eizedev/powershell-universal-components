---
description: "Live updates of New-UDEChart: Set-UDEChartData appends new rows with -Append and -MaxRows or replaces a chart's data on the page, keeps zoom and hidden series, and how to keep the rows in $Cache when reloads or reconnects matter."
---

# Live updates

`Set-UDEChartData` changes the data of a chart on the page without drawing the page again. Zoom and
hidden series stay. Each update moves the drawn lines to their new points, so a chart updated every
second is always drawn completely. A series that is new or changes its place is drawn in, such as a
`-GroupBy` group that appears and the groups after it.

A series `id` set with `-Options` becomes the start of the series' id, followed by its place and a
hash of its settings.

## Append new rows

With `-Append`, only the new rows travel to the browser. The chart adds them after the rows it shows.
`-MaxRows` keeps only the newest rows, so a chart that gets a sample every second for an hour holds
3600 rows and never sends them again. It counts rows, not points: with `-GroupBy` and two groups,
3600 rows are 1800 points per line.

The examples on this page take their samples from `Get-MyCounter`. Replace it with your own source;
each row needs a time column that sorts, such as a `[datetime]`. Define the function in the app
script, before `New-UDApp`, as below: the endpoints of the app then find it.

```powershell
function Get-MyCounter {
    [pscustomobject]@{ Time = Get-Date; Load = Get-Random -Maximum 100 }
}

New-UDApp -Title 'CPU' -Content {
    New-UDEChart -Id 'cpu' -Data @() -Type line -X Time -Y Load
    New-UDElement -Tag div -AutoRefresh -RefreshInterval 1 -Endpoint {
        Set-UDEChartData -Id 'cpu' -Data (Get-MyCounter) -Append -MaxRows 3600
    }
}
```

Everything that reads the rows sees all of them, as after a replace: `-GroupBy`, `-Facet`, `-Trend`,
`-Aggregate`, `-Sparkline`, the CSV and Excel export, and the row of a click.

### Order

The chart keeps the rows in the order they arrive. Send them in time order: ECharts draws a line on
a time axis from row to row, so an older row sent late draws the line back.

- On a category axis, a row whose category is already there replaces that category's value.
- With `-Aggregate`, the chart adds that row to the category's value instead.

A zoomed window keeps its percent positions, so the times it shows shift as rows come in. A window
at the right end follows the newest rows.

## Replace all rows

Without `-Append`, the rows you send replace all rows of the chart.

```powershell
New-UDEChart -Id 'cpu' -Data @() -Type line -X Time -Y Load
New-UDElement -Tag div -AutoRefresh -RefreshInterval 5 -Endpoint {
    Set-UDEChartData -Id 'cpu' -Data (Get-MyCounter)
}
```

The same works for a drill-down: `-OnClick` plus `Set-UDEChartData` with the level below.

## When reloads or reconnects matter

The `-Append` example above is enough while a lost row does no harm. When a reload or a reconnect
must not lose rows, use the recipe in this section.

The browser keeps the appended rows only while the page is open. After a reload the chart starts again
from its `New-UDEChart -Data`, and so it does when a `New-UDDynamic` around it runs again
(`Sync-UDElement` on the dynamic). `Sync-UDElement` on the chart itself keeps its rows. The page also
misses rows sent while the connection is down: when PSU reconnects, the updates sent in between do
not arrive. Two batches that reach the page before it draws again keep only the second one. That is
rare, as the page draws each update as it comes, and the full replace below brings those rows back
too.

So keep the rows on the server as well: one scheduled endpoint samples for everyone, the chart starts
from those rows, and each page appends only the rows it has not got yet.

```powershell
function Get-MyCounter {
    [pscustomobject]@{ Time = Get-Date; Load = Get-Random -Maximum 100 }
}

New-UDEndpoint -Schedule (New-UDEndpointSchedule -Every 1 -Second -Consecutive) -Endpoint {
    # before the first run $Cache:Cpu is unset: .Where drops that empty row
    $Cache:Cpu = @(@($Cache:Cpu).Where({ $_ }) + (Get-MyCounter)) | Select-Object -Last 3600
} | Out-Null

New-UDApp -Title 'CPU' -Content {
    $rows = @($Cache:Cpu).Where({ $_ })
    $Page:CpuSent = if ($rows) { $rows[-1].Time }
    New-UDEChart -Id 'cpu' -Data $rows -Type line -X Time -Y Load
    New-UDElement -Tag div -AutoRefresh -RefreshInterval 1 -Endpoint {
        $all = @($Cache:Cpu).Where({ $_ })
        $Page:Ticks = [int]$Page:Ticks + 1
        if ($Page:Ticks % 60 -eq 0) {
            # once a minute all rows, so rows lost on the way come back
            Set-UDEChartData -Id 'cpu' -Data $all
            $Page:CpuSent = if ($all) { $all[-1].Time }
            return
        }
        # the rows after the last one sent: walk back from the newest
        $first = $all.Count
        while ($first -gt 0 -and ($null -eq $Page:CpuSent -or $all[$first - 1].Time -gt $Page:CpuSent)) { $first-- }
        if ($first -lt $all.Count) {
            Set-UDEChartData -Id 'cpu' -Data $all[$first..($all.Count - 1)] -Append -MaxRows 3600
            $Page:CpuSent = $all[-1].Time
        }
    }
}
```

- `$Cache:Cpu` holds the newest 3600 rows for everyone. A reload draws the chart from it.
- `-Consecutive` keeps two runs of the sampler from overlapping: each run reads `$Cache:Cpu` and
  writes it back, and an overlapping run would drop the other's row.
- Use the same number for `Select-Object -Last` and `-MaxRows`, so the page and the server keep the
  same rows.
- `$Page` belongs to one open page. All tabs of a user share one `$Session`, so a `$Session`
  variable would let one tab take the rows of another.
- A tick whose update is lost still moves `$Page:CpuSent` on, so the page misses those rows. The
  full replace once a minute brings them back. Send it from the same tick and set `$Page:CpuSent`
  with it: a replace from another timer would make the next tick append rows the page already has.
