---
description: "Live updates of New-UDEChart: Set-UDEChartData replaces a chart's data on the page or appends new rows with -Append and -MaxRows, and keeps zoom and hidden series."
---

# Live updates

`Set-UDEChartData` changes the data of a chart on the page without drawing the page again. Zoom and
hidden series stay.

## Replace all rows

Without `-Append`, the rows you send replace all rows of the chart.

```powershell
New-UDEChart -Id 'cpu' -Data @() -Type line -X Time -Y Load
New-UDElement -Tag div -AutoRefresh -RefreshInterval 5 -Endpoint {
    Set-UDEChartData -Id 'cpu' -Data (Get-MyCounters)
}
```

The same works for a drill-down: `-OnClick` plus `Set-UDEChartData` with the level below.

## Append new rows

With `-Append`, only the new rows travel to the browser. The chart adds them after the rows it shows.
`-MaxRows` keeps only the newest rows, so a chart that gets a sample every second for an hour holds
3600 rows and never sends them again. It counts rows, not points: with `-GroupBy` and two groups,
3600 rows are 1800 points per line.

```powershell
New-UDEChart -Id 'cpu' -Data @() -Type line -X Time -Y Load -Options @{ animation = $false }
New-UDElement -Tag div -AutoRefresh -RefreshInterval 1 -Endpoint {
    Set-UDEChartData -Id 'cpu' -Data (Get-MyCounter) -Append -MaxRows 3600
}
```

`-Options @{ animation = $false }`: each update draws the lines in again, which takes ECharts about
a second. With an update every second or faster, the lines would never be drawn completely.

Everything that reads the rows sees all of them, as after a replace: `-GroupBy`, `-Facet`, `-Trend`,
`-Aggregate`, `-Sparkline`, the CSV and Excel export, and the row of a click.

### Order

The chart keeps the rows in the order they arrive. Send them in time order: ECharts draws a line on a time axis from row
to row, so an older row sent late draws the line back.

- On a category axis, a row whose category is already there replaces that category's value.
- With `-Aggregate`, the chart adds that row to the category's value instead.

### After a reload, and lost rows

The browser keeps the appended rows only while the page is open. After a reload the chart starts again
from its `New-UDEChart -Data`. The page also misses rows sent while the connection is down: when
PSU reconnects, the updates sent in between do not arrive.

So keep the rows on the server as well: one scheduled endpoint samples for everyone, the chart starts
from those rows, and each page appends only the rows it has not got yet.

```powershell
New-UDEndpoint -Schedule (New-UDEndpointSchedule -Every 1 -Second) -Endpoint {
    $Cache:Cpu = @($Cache:Cpu) + (Get-MyCounter) | Select-Object -Last 3600
} | Out-Null

New-UDApp -Title 'CPU' -Content {
    $rows = @($Cache:Cpu)
    $Page:CpuSent = if ($rows) { $rows[-1].Time }
    New-UDEChart -Id 'cpu' -Data $rows -Type line -X Time -Y Load -Options @{ animation = $false }
    New-UDElement -Tag div -AutoRefresh -RefreshInterval 1 -Endpoint {
        $all = @($Cache:Cpu)
        $Page:Ticks = [int]$Page:Ticks + 1
        if ($Page:Ticks % 60 -eq 0) {
            # once a minute all rows, so rows lost while the connection was down come back
            Set-UDEChartData -Id 'cpu' -Data $all
            $Page:CpuSent = if ($all) { $all[-1].Time }
            return
        }
        $new = @($all | Where-Object { $null -eq $Page:CpuSent -or $_.Time -gt $Page:CpuSent })
        if ($new) {
            Set-UDEChartData -Id 'cpu' -Data $new -Append -MaxRows 3600
            $Page:CpuSent = $new[-1].Time
        }
    }
}
```

- `$Cache:Cpu` holds the newest 3600 rows for everyone. A reload draws the chart from it.
- Use the same number for `Select-Object -Last` and `-MaxRows`, so the page and the server keep the
  same rows.
- `$Page` belongs to one open page. All tabs of a user share one `$Session`, so a `$Session`
  variable would let one tab take the rows of another.
- A tick whose update is lost still moves `$Page:CpuSent` on, so the page misses those rows. The
  full replace once a minute brings them back. Send it from the same tick and set `$Page:CpuSent`
  with it: a replace from another timer would make the next tick append rows the page already has.
