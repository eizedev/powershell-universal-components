---
description: "New-UDEChart - interactive Apache ECharts charts in PSU apps: name the columns, pick one of the chart types, and get zoom, tooltips, click events, light and dark theme and export."
---

# ECharts

`New-UDEChart` draws interactive [Apache ECharts](https://echarts.apache.org/) charts in PSU apps: name
the columns of the data, pick a type, and the chart comes with zoom, tooltips, range selection, click
events, light and dark theme and CSV/Excel export.

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/echarts-light.webp" aria-label="Film: why did the tickets go up?" aria-describedby="film-echarts">
<source src="../assets/films/echarts-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/echarts-dark.webp" aria-label="Film: why did the tickets go up?" aria-describedby="film-echarts">
<source src="../assets/films/echarts-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-echarts">Film without sound: one command draws the tickets per day and team. The reader switches between bars and lines, zooms into the week with the peak, hides a team, and clicks the highest bar: 96 of 130 tickets are about VPN. Selecting that week filters the table below. Then the data is exported to Excel. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/service-desk.ps1">service-desk.ps1</a>.</figcaption>
</figure>

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts
```

In the PowerShell Gallery: [PowerShellUniversal.Component.ECharts](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#echarts){ .md-button }

![ECharts in the light theme: backup jobs of a night as a gantt chart with one failed job, bars with a dashed average, a trend and pins on the highest and lowest month, and a labelled donut](../assets/images/screenshot-highlights-light.png#only-light)
![ECharts in the dark theme: backup jobs of a night as a gantt chart with one failed job, bars with a dashed average, a trend and pins on the highest and lowest month, and a labelled donut](../assets/images/screenshot-highlights-dark.png#only-dark)

A click runs your PowerShell. Here it opens a window with the job's last runs
([Interaction](interaction.md)). The code of both pictures:
[examples/highlights.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/examples/highlights.ps1).

![ECharts in the light theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](../assets/images/screenshot-job-details-light.png#only-light)
![ECharts in the dark theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](../assets/images/screenshot-job-details-dark.png#only-dark)

## First charts

### A bar chart from any PowerShell objects

--8<-- "examples/a-bar-chart-from-any-powershell-objects.md"

### Long data: one series per group

--8<-- "examples/long-data-one-series-per-group.md"

## Chart types

| `-Type` | Columns | Notes | Examples |
| --- | --- | --- | --- |
| `line`, `area`, `step`, `bar`, `scatter` | `-X`, `-Y` (one or more), `-GroupBy` | `-Stacked`, `-Normalize` (100 %), `-Horizontal`, `-Smooth`, `-SecondaryY`, `-LogScale`; `-Size` for bubbles | [Bars](bars.md), [Lines and time](lines-and-time.md), [Comparisons](comparisons.md) |
| `pie`, `donut`, `funnel` | `-X` (name), `-Y` (value) | labels with value and share | [Shares](shares.md) |
| `heatmap` | `-X`, `-Y` (categories), `-Value` | colour scale with `-Min`, `-Max` | [Heatmaps and calendars](heatmaps.md) |
| `calendar` | `-X` (date), `-Y` | one calendar per year, limited to the days with data | [Heatmaps and calendars](heatmaps.md) |
| `boxplot` | `-X` (group), `-Y` (values) | quartiles, whiskers and outliers are computed | [Distributions](distributions.md) |
| `strip` | `-X` (category), `-Y` (values), `-GroupBy` | every value as a point, side by side | [Distributions](distributions.md) |
| `histogram` | `-Y` (values), `-Bins` | median line unless `-MarkLine` says otherwise | [Distributions](distributions.md) |
| `candlestick` | `-X` (date), `-Open`, `-Close`, `-Low`, `-High`, `-Volume` | volume in its own panel | [Finance](finance.md) |
| `gauge` | `-Y` (first row), `-Min`, `-Max` | `-GaugeStyle Progress \| Ring \| Grade`, `-Thresholds` | [Operations](operations.md) |
| `radar` | `-X` (series name), `-Y` (axes) | | [Comparisons](comparisons.md) |
| `sankey` | `-Source`, `-Target`, `-Value` | | [Relations](relations.md) |
| `treemap`, `sunburst` | `-Path` (columns from the root, or one column "a/b/c"), `-Y` | click to zoom in | [Shares](shares.md) |
| `waterfall` | `-X` (step), `-Y` (change), `-Totals` | steps in `-Totals` show the running total | [Finance](finance.md) |
| `events` | `-X` (lane), `-Start`, `-GroupBy` (colour), `-Size` | one circle per event; a time line per lane, or one grid for many lanes | [Operations](operations.md) |
| `gantt` | `-X` (lane), `-Start`, `-End`, `-GroupBy` (colour), `-Value` (label) | backup windows, maintenance, on-call; zoom along time | [Operations](operations.md) |
| `graph` | `-Source`, `-Target`, `-GroupBy`, `-TargetGroup` | dependencies and topology; `-Layout Force \| Circular \| Layered`, `-EdgeLabel` (ports on the lines), `-Undirected` | [Relations](relations.md) |
| `tree` | `-Path` (levels, or one column "a/b/c") | folders, vCenter > cluster > host > VM; `-Orient LR \| TB \| Radial`, `-Depth`, `-RootName` | [Relations](relations.md) |
| `chord` | `-Source`, `-Target`, `-Value` | overlaps or hand-overs between the same set of things | [Relations](relations.md) |
| `parallel` | `-Y` (axes), `-X` (name), `-GroupBy` | many items across many measures; drag along an axis to filter | [Comparisons](comparisons.md) |
| `themeriver` | `-X` (date), `-GroupBy`, `-Y` | how a mix of categories changes over time | [Lines and time](lines-and-time.md) |
| `matrix` | `-Y` (rows), `-GroupBy` (columns), `-X` (inside a cell), `-Value`, `-CellType` | a table of sparklines, for example KPIs per customer; one scale per column | [Comparisons](comparisons.md) |
| `polar` | `-X` (around the circle), `-Y` or `-GroupBy` | hours of the day, weekdays; `-Stacked` | [Comparisons](comparisons.md) |
| `radialbar` | `-X` (one ring each), `-Y`, `-Max` | progress per customer or service; the longest ring is three quarters of the circle | [Comparisons](comparisons.md) |
| `bump` | `-X` (period), `-GroupBy` (item), `-Y` (value) | the rank of each item per period, highest value first | [Comparisons](comparisons.md) |
| `pareto` | `-X` (category), `-Y` or `-Aggregate Count`, `-GroupBy` | bars largest first, cumulative share on a right axis, `-ParetoThreshold` | [Bars](bars.md) |

More: `-Facet <column>` draws one small chart per value with a shared scale (small multiples),
`-Sparkline` a tiny trend without axes for tiles (line, area, bar), `-Breaks`/`-YBreaks` cut ranges out
of an axis, `-Rose` turns a pie into a Nightingale chart, `-Band Low, High` shades a range, `-MarkArea`
marks a time window. Everything else in Apache ECharts is one [`-Options`](options.md) hashtable away;
[the gallery page](gallery.md) maps the Apache ECharts gallery to parameters. `-Facet` works with
`-Horizontal` and `-SecondaryY` (each cell gets the second axis); `-Thresholds` is not drawn in its cells.

All parameters: [Reference](reference.md).
