# Changelog

All notable changes to PowerShellUniversal.Component.ECharts. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.5.0] - 2026-12-12

### Upgrading from 0.4.0

What a chart shows differently after the update, and how to keep the 0.4.0 result where there is a way:

- `-Facet`: with the default text sizes each cell's plot sits 10 px lower (12 px in charts up to
  520 px wide), so its title clears the top value label. `--psu-chart-facet-title-gap` (default
  `6px`) takes back up to 6 px of it; a cell's `grid` in `-Options` sets its place.
- `-Title` with `-SecondaryY`: on an upright chart with the toolbox, the plot starts one row (24 px)
  lower. `grid.top` in `-Options` keeps the old place; without the toolbox (`-NoToolbox`) the plot
  does not move.
- `-Options` wins at every width: a legend, title, grid, label or radius set there stays on a chart
  at or below `-NarrowWidth` (default 520 px). For the narrow layout, leave that key out of `-Options`.
- A series `id` set with `-Options` is now the start of the series' id. Page script that addresses a
  series by that id (`dispatchAction` with `seriesId`) reads the full id from `getOption()` first.
- The legend name of a `-Trend Linear` line follows the chart's language: see the break under
  Changed.
- `-XTitle` at the end of the x axis of an upright chart takes at most 30 % of the chart's width; a
  longer name ends in an ellipsis. `--psu-chart-axis-name-max` raises the share, up to half the width
  right of the plot's left margin; `grid.right` and `xAxis.nameTruncate` in `-Options` replace the cap.
- Waterfall totals and a grade gauge's arc without `-Thresholds` take the first palette colour instead
  of the fixed blue `#5470c6`. To keep the blue, set `-TotalColor '#5470c6'`, or for the gauge
  `-Thresholds @{ value = <its -Max>; color = '#5470c6' }`. The smaller colour shifts ("no data" text,
  funnel label lines, the fill of axis breaks, text in gantt bars) are listed under Changed.

### Added

- `-Type pareto`: the categories of `-X` as bars, largest first, and the cumulative share of the total
  as a line on a right axis from 0 to 100 %, with a reference line at `-ParetoThreshold` (default 80).
  The bars after the category that reaches it are dimmed; their value labels keep full contrast.
  `-GroupBy` stacks the bars per group, ranked by the category's total; `-Horizontal` puts the
  largest category on top. Without a value column the rows are counted. Categories with a negative
  value are left out, and the chart says how many. The tooltip shows value, share and cumulative
  share, also with `-TooltipTemplate`. The line and the reference line take the theme's text and
  muted colours; the new `--psu-chart-pareto-*` properties style them and the dimming for an app,
  `-ParetoStyle` for one chart. Parameters the type does not apply give a warning
  ([#368](https://github.com/eizedev/powershell-universal-components/issues/368)).
- `-Trend MovingAverage` with `-TrendWindow` (default 5): a dashed line per series, each point the
  mean of the last n points with a value. It has the colour of its series, shows in the axis tooltip
  and is named `<series> (<n>-point average)` in the legend; `-TrendName` overrides it.
  `-TrendStyle @{ Color; Width; Dash }` styles the lines of `-Trend` in one chart; the properties
  `--psu-chart-trend-color`, `--psu-chart-trend-width` and `--psu-chart-trend-dash` style them in every
  chart of an app. Widths take `px`, a bare number, `rem` or `em`. A warning comes for `-Forecast` or
  `-TrendTarget` with a moving average, `-TrendWindow` without one, an unknown `-TrendStyle` key or
  invalid value, and `-TrendStyle` without `-Trend` or on a chart type without trend lines
  ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
- `Set-UDEChartData -Append` sends only the new rows; the chart adds them after the rows it shows,
  in the order they arrive. `-MaxRows` keeps the newest rows. `-GroupBy`, `-Facet`, `-Trend`, the
  export and the row of a click see all rows. The live updates page shows how an app keeps the rows
  in `$Cache`, so a reload starts from them
  ([#369](https://github.com/eizedev/powershell-universal-components/issues/369)).
- `-NarrowWidth` and `-TinyWidth`: the chart widths (default 520 and 360 px) at which a chart adapts
  to a phone and drops value labels and the toolbox; `0` turns a rule off, but a tiny chart keeps the
  narrow rules, so `-TinyWidth 0` is needed as well to turn off every rule ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- `-TotalColor` for the total bars of a waterfall; default: the first palette colour
  ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- Theme properties `--psu-chart-fill-text-dark` and `--psu-chart-fill-text-light` (text on fills),
  `--psu-chart-rise` and `--psu-chart-fall` (waterfall steps), `--psu-chart-shade` and
  `--psu-chart-shade-border` (`-Band`, `-MarkArea`, axis breaks), `--psu-chart-fullscreen-background`
  and `--psu-chart-error` ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- Theme property `--psu-chart-facet-title-gap`: the room between a `-Facet` cell's title and the top
  label of its value axis (default `6px`)
  ([#362](https://github.com/eizedev/powershell-universal-components/issues/362)).

### Changed

- A series id set with `-Options` becomes the start of the series' id, followed by its place and a
  hash of its settings, so an update keeps the series
  ([#385](https://github.com/eizedev/powershell-universal-components/issues/385)).
- **Breaking:** the legend name of a `-Trend Linear` line is in the chart's language, from `-Locale`
  or the browser's language without it: "Sales (tendance)" in French, "Sales (Trend)" in German.
  Before, it was "Sales (trend)" in every language
  ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
  - Who is affected: an app with a `-ColorMap` entry or an `-OnLegendChange` handler that names a
    trend line, in a language whose text is not "trend", such as French, Spanish, Italian,
    Portuguese, Finnish, Russian, Ukrainian, Japanese, Chinese or Korean. `-ColorMap` matches names
    without regard to case, so "(Trend)" in German still matches.
  - What to do: name the trend line in the chart's language, set one name with `-TrendName`, or set
    `-Locale en-US` to keep the English name.
- Waterfall totals and a grade gauge's arc without `-Thresholds` take the first palette colour
  (`--psu-chart-1`) instead of a fixed blue. The "no data" text takes `--psu-chart-muted`, the lines to
  funnel labels outside their stages `--psu-chart-muted` instead of half-transparent page text, and the
  fill of axis breaks the shade of `-Band` (alpha 0.12 to 0.14) ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- Text in gantt bars contrasts with the bar's fill (dark on pale bars) and follows the series'
  `label.fontSize` and `--psu-chart-font-size`; `-EdgeLabel` text sits on the series' `edgeLabel`,
  where `-Options` and `--psu-chart-font-size` reach it ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).

### Fixed

- The examples of `Set-UDEChartData` run on every PSU host: they no longer use `Get-Counter`, which
  exists only on Windows, and the first one no longer adds an empty row to a new `$Cache:Cpu`.
- A chart updated by `Set-UDEChartData` moves its drawn series to the new data instead of drawing them
  in again, so a line updated every second is always drawn completely; `-Options @{ animation = $false }`
  is no longer needed for it. A series that is new or changes its place is drawn in, as on a new chart
  ([#385](https://github.com/eizedev/powershell-universal-components/issues/385)).
- A chart that started with `-Data @()` no longer fails with "Cannot read properties of null (reading
  'start')" when the app switches between light and dark
  ([#404](https://github.com/eizedev/powershell-universal-components/issues/404)).
- The "No data" text goes when rows arrive in a chart that started with `-Data @()`
  ([#405](https://github.com/eizedev/powershell-universal-components/issues/405)).
- A chart that grows wider than `-NarrowWidth` or `-TinyWidth` again, or whose breakpoints change at
  the same size, gets back the toolbox buttons, sizes and gaps the narrow and tiny rules hid or made
  smaller; zoom, legend selection and brush stay ([#395](https://github.com/eizedev/powershell-universal-components/issues/395)).
- After a reader zooms, the zoom slider no longer covers the axis labels when the chart draws again
  after a resize or a data update. `Get-UDElement` returns `.selected`, `.range` and `.zoom` as before
  ([#399](https://github.com/eizedev/powershell-universal-components/issues/399)).
- `-XTitle` at the end of the x axis of an upright chart (not `-Horizontal`) keeps its room on a
  narrow chart instead of being cut off. The room is at most 30 % of the chart's width at every
  width, and follows the width on resize; a longer name ends in an ellipsis.
  The theme property `--psu-chart-axis-name-max` sets the share, and `-Options` (`grid.right`,
  `xAxis.nameTruncate`) wins ([#397](https://github.com/eizedev/powershell-universal-components/issues/397)).
- With `-Title` and `-SecondaryY`, the top label of the right value axis and its `-SecondaryTitle` no
  longer sit under the toolbox: the plot starts one row lower, as in a pareto chart. A `grid.top` set
  in `-Options` wins ([#388](https://github.com/eizedev/powershell-universal-components/issues/388)).
- Trend lines keep their look: the toolbox's line, bar and stack switches change only the data
  series, so a trend line stays a dashed line and is not stacked, and a `-Band` keeps its shading. In
  a `-Sparkline` a trend line stays dashed, without area, smoothing or the marker of the latest value.
  A trend leaves out values that are not finite numbers (Infinity) instead of fitting or averaging
  them ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
- Data sent with `Set-UDEChartData` stays when PSU mounts the chart again on a light/dark switch.
  Before, the chart showed its `New-UDEChart -Data` again until the next update
  ([#369](https://github.com/eizedev/powershell-universal-components/issues/369)).
- `-Facet`: a cell's title no longer overlaps the top label of its value axis. The band above each
  cell grows with the cell title's text and the axis labels as they are drawn, also for
  `--psu-chart-font-size`, the smaller text of narrow charts and `-Options`
  ([#362](https://github.com/eizedev/powershell-universal-components/issues/362)).
- `-Horizontal` with `-Facet` draws one horizontal bar chart per cell, with one value scale for all
  cells. Before, the chart showed an error
  ([#374](https://github.com/eizedev/powershell-universal-components/issues/374)).
- `-Horizontal` with `-SecondaryY` draws the secondary columns against a second value axis along the
  top, with room above the plot for its labels. Before, the chart showed an error. Horizontal bar
  series now name their value axis with `xAxisIndex` (this matters only for series overrides in
  `-Options`)
  ([#374](https://github.com/eizedev/powershell-universal-components/issues/374)).
- `-SecondaryY` with `-Facet` gives each cell the second value axis, with one scale for all cells
  and its labels beside the last cell of each row. Before, the secondary columns were drawn on the
  scale of the first axis
  ([#375](https://github.com/eizedev/powershell-universal-components/issues/375)).
- `-Facet` with `-OnClick` (and the other events that send rows): a click sends the row behind the
  clicked item. Before, it took the item's position inside its cell as a position in all rows of the
  chart: wrong in every cell after the first, and in the first too when the rows were not sorted by
  the `-Facet` column. `-LabelColumn` and `-LabelTemplate` in `-Facet` cells now show
  their own row the same way
  ([#383](https://github.com/eizedev/powershell-universal-components/issues/383)).
- `-Facet` with `-Stacked`: each cell stacks its own values. Before, the bars of a cell started on
  top of the stacks of the cells before it, so they floated or left the plot. The value scale all
  cells share now reaches the largest stack, not only the largest single value; positive and
  negative values stack apart, as the bars do. This also holds for `-Horizontal` and the
  `-SecondaryY` axis, and `-Band` no longer bleeds from one cell into the next.
- `-Trend Linear` on a time or value axis with more than 20000 points draws its trend line. Before,
  it was left out without a word.
- `-Options` wins at every width: below 520 px the narrow rules replaced a legend, title, grid,
  labels or radius set there. A narrow pie keeps `-Legend` instead of a legend at the bottom. A
  `label.color` set in `-Options` for a pie, funnel, treemap or sunburst series is kept, and a funnel
  keeps the `left` and `width` set in `-Options` when its labels move outside
  ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).

## [0.4.0] - 2026-12-11

### Added

- `-Type strip`: every value of `-Y` as a point in its `-X` category, coloured by `-GroupBy`, so
  clusters and gaps show that a boxplot hides. Up to 2000 points they are placed side by side
  where the band has room; above that, they are spread at random. The points are translucent, so
  dense spots look darker. The tooltip shows the point's row ([#353](https://github.com/eizedev/powershell-universal-components/issues/353)).
- `-Type events`: one circle per row at its `-Start` time in its `-X` lane, coloured by `-GroupBy`,
  sized by `-Size`; the rows of a gantt work as they are. `-EventStyle Lanes` draws a time line per
  lane, `Grid` one time axis with the lanes as rows; `Auto` (default) takes Lanes while each lane
  gets about 50 px of the chart's height. One zoom moves every lane; `-ColorMap` and series
  `-Options` reach every lane
  ([#354](https://github.com/eizedev/powershell-universal-components/issues/354)).
- `-MarkArea`: an item's `label` sets the label options of the range's name
  ([#350](https://github.com/eizedev/powershell-universal-components/issues/350)).

### Fixed

- Labels inside stacked bars (`-Stacked -DataLabels`) take the text colour with the higher contrast
  to their bar: dark on a pale series, white on a dark one. Before, they were always white
  ([#331](https://github.com/eizedev/powershell-universal-components/issues/331)).
- `-MarkLine 'average'` (and `median`, `min`, `max`) with `-Trend` or `-Band` puts its lines on the
  data series only. Before, the trend line and the band got statistic lines of their own, and a
  trend's target line was replaced ([#238](https://github.com/eizedev/powershell-universal-components/issues/238)).
- `-Facet` lays out its cells for the drawn height, so `-Height 70vh` or `30rem` works. Before, the
  number was read as pixels, and the cells were squeezed into the top of the chart
  ([#190](https://github.com/eizedev/powershell-universal-components/issues/190)).
- A gauge that the layout moves or shrinks (a wide, low chart, or below the toolbox) draws its rings.
  Before, `-GaugeStyle Ring` drew only the legend and no rings ([#58](https://github.com/eizedev/powershell-universal-components/issues/58)).
- `-MarkArea`: the range's name is in the theme's text colour at the chart's font size, a range takes
  part in no series' hover (it no longer highlights the first series or fades with it), and a range
  over one category (`from` = `to`) shades that category
  ([#350](https://github.com/eizedev/powershell-universal-components/issues/350)).
- A chart with more than one of `-OnClick`, `-OnSelect`, `-OnZoom` and `-OnLegendChange` runs the right
  script block for each event. Before, all were registered under the chart's id and the last one ran
  for every event: a click ran `-OnLegendChange`, for example
  ([#61](https://github.com/eizedev/powershell-universal-components/issues/61)).
- A chart takes the colours of an app stylesheet that loads after the chart was first drawn, or that is
  removed again (`--psu-chart-*`, see Themes). Before, it kept its first colours until the next switch
  between light and dark ([#257](https://github.com/eizedev/powershell-universal-components/issues/257)).
- A heatmap, faceted charts, a radar and a matrix of more than about 125,000 values no longer fail
  with "Maximum call stack size exceeded": their scale is found with a loop, as `-Aggregate`
  already did.
- The CSV export builds its number format once per export, not once per cell; a large export was
  about 60 times slower than needed.
- `-Format currency:<code>` with a code the browser does not know, such as `currency:EURO`, shows
  plain numbers, as an unknown format name does. Before, the chart showed an error, and the export of such a
  column failed.
- Full screen paints PSU's page background behind the chart. On a page whose body is transparent the
  browser's black backdrop showed.
- A chart with `-Group` stays linked to its group after the module draws it again for another
  `-Renderer` or locale.
- `-OnClick` and `-OnSelect` hand back the row behind the clicked point also when the chart's data
  holds entries that are no objects, such as `$null`. Before, the row came from the wrong place in the
  data. `New-UDEChart` and `Set-UDEChartData` never send such entries. This affects only an app that
  sets the data another way, such as `Set-UDElement -Properties @{ data = ... }`.
- The zoom, the series hidden in the legend and a brushed range stay when PSU's light/dark switch
  changes the theme. Before, the chart started over at full range with every series shown. No
  `-OnZoom`, `-OnSelect` or `-OnLegendChange` runs for the switch.
- `-MarkLine 'average'` (and `median`, `min`, `max`) with several series: the label of the higher line
  sits above it and the lower one's below. Before, the side came from the series' order, so the labels
  of close lines overlapped when the second line was higher. Where another series has the same
  statistic on the same axis, a label position for a series' whole `markLine` in `-Options` no
  longer moves these labels; set it per line instead:
  `markLine = @{ data = @(@{ label = @{ position = 'insideStartBottom' } }) }`.

### Changed

- `-MarkArea` on a category axis of a line, area, step or scatter chart covers its categories whole,
  as on bars: `W04` to `W06` shades from the left edge of `W04` to the right edge of `W06`. Before, it
  ran from the centre of `W04` to the centre of `W06`.
- A `-MarkArea` range no longer reacts to the mouse: hovering it highlights nothing and shows no
  tooltip, and hovering a series no longer fades it.
- **Breaking:** the chart's own texts follow `-Locale`, or the browser's language without it, as
  ECharts' texts do: the toolbox buttons, "Total" in a stack's tooltip, the box plot statistics and its
  "Outliers" series, the histogram's "Count" axis, the candlestick's "Price" and "Volume" series, and
  "No data". Before, they were English in every language.
  - Who is affected: an app with a `-ColorMap` entry or a click handler that names "Outliers",
    "Volume" or "Price".
  - What to do: set `-Locale` on that chart and name the series in that language, or set
    `-Locale en-US` to keep the English names.
- `ConvertTo-PSUComponentData`, the data conversion all modules share, keeps its C# converter in
  `RowConverter.cs` and its helpers one function per file. The rows it returns are unchanged.
- The module's code is one function per file in `Public/` and `Private/`; the `.psm1` only loads them.
  `New-UDEChart` runs its steps through helpers. Commands, parameters, help and output are unchanged
  ([#169](https://github.com/eizedev/powershell-universal-components/issues/169)).
- The help of `-Value`, `-Path`, `-Source` and `-Target` names every chart type that reads them.
- The component passes the React hooks lint rules, which are now errors in CI: the latest props
  for its event handlers are kept in a ref written in an effect, not during render
  ([#217](https://github.com/eizedev/powershell-universal-components/issues/217)). Clicks, selections, zoom, the
  export buttons and the theme switch work as before.
- The PowerShell Gallery links the docs: the project link (`ProjectUri`) is the module's page on
  the docs site, no longer the repository, and the description names it in its first sentence
  ([#200](https://github.com/eizedev/powershell-universal-components/issues/200)).

## [0.3.1] - 2026-11-22

### Fixed

- `Get-UDElement -Id <chart id>` returns the last click (`.selected`), range (`.range`) and zoom
  (`.zoom`), as documented. It returned the string `"null"` on PSU 2026.3.4. It returns only
  these and the id, not the chart's data
  ([#159](https://github.com/eizedev/powershell-universal-components/issues/159)).
  The answer comes from `shared/js/elementState.js`, new in the repository's shared code.

## [0.3.0] - 2026-11-09

### Added

- `-TooltipMode Auto | Item | Axis | None`, or a hashtable per chart type (`@{ line = 'Axis'; '*' = 'Auto' }`)
  to set it for every chart of an app with `$PSDefaultParameterValues`.
- `Private/SHARED.txt` in the built module: the content hashes of the repository's `shared/` code it was
  built from, to compare two builds or releases.

### Changed

- **Breaking:** tooltips of bar, line, area and step charts show the element under the pointer: a bar,
  a stacked segment (with the stack total) or a line point alone; between them all series at that
  position, between stacked bars the total only. Before, every series at the position was listed, also
  when the pointer was on one segment.
  - Who is affected: readers who compare the series of a position in the tooltip.
  - What to do: `-TooltipMode Axis` lists every series at the position as before.
- Stacked tooltips have a total row in every mode (with `-SecondaryY` one per axis); switching line,
  bar or stack in the toolbox is followed, Restore goes back. The tooltip text of these charts is the
  module's own now: one line per series (`Name: value`), series without a value at that position left
  out (ECharts showed "-").
- A hovered bar or polar bar lights up alone instead of its whole series, matching the tooltip.
- Data conversion is about ten times faster (a DataTable of 5000 rows and 12 columns: 2.4 to 2.9 s
  before, about 40 ms now, measured on a PSU test instance): no function call per cell, and large
  DataTables go through a small class compiled on first use (Add-Type, once per PSU process). The rows
  the component gets are the same as before.

## [0.2.0] - 2026-11-06

### Added

- `-ColorMap @{ Failed = '#E3000F'; Success = '#287233' }`: a fixed colour per category name for series,
  data items and gantt groups of every chart type, optionally one per mode; the documentation lists
  the palette order per type.
- `--psu-chart-font-size` in the app's stylesheet sets the base text size of every chart: axis labels,
  legend, data labels, tooltips and titles grow or shrink by the same factor, also in narrow charts.

### Fixed

- The first and last label of a time axis are aligned inwards: a tick at the edge of a narrow chart
  is no longer cut ("07:0").
- Radial bar values at the end of rings on the lower half of the circle read upright instead of upside
  down.
- Time axes without `-XFormat` (line, area, bar, gantt, themeriver) write the date where a day starts
  ("5 Nov" in the chart's locale) instead of the bare day number, and times and month names in
  `-Locale`.
- Funnel stages too small for their label (the last stages, or all stages of a low chart with many of
  them) put the label on one line right of a narrower funnel, in the page's text colour, instead of
  letting it run out of the stage (dark text on the page background in dark mode) or over the
  neighbouring labels; hidden only when there is no room at all.
- Layered network graphs (`-Layout Layered`) stay clear of legend and toolbox and keep their nodes and
  labels inside the chart in narrow containers; their nodes stay round at every chart shape.
- Radial bar names no longer run under the round ends of the rings.

## [0.1.0] - 2026-11-06

### Added

- `New-UDEChart` with 29 chart types on Apache ECharts 6.1: line, area, step, bar, scatter, pie, donut,
  funnel, heatmap, calendar, boxplot, histogram, candlestick, gauge, radar, sankey, treemap, sunburst,
  waterfall, gantt, graph (force, circular or layered, with edge labels), tree, chord, parallel,
  themeriver, matrix (sparklines per row and column), polar, radialbar, bump.
- Labels and tooltips from the row behind a point (`-LabelColumn`, `-LabelTemplate`,
  `-TooltipColumns`, `-TooltipTemplate`) with named formats; tooltip values HTML-escaped.
- Pins (`-MarkPoint`), linear trends with forecast and target date (`-Trend`, `-Forecast`,
  `-TrendTarget`), shaded bands (`-Band`), time windows (`-MarkArea`), gauge styles and thresholds,
  rose charts, bubble size (`-Size`), legend placement and type (`-Legend`, `-LegendType`),
  `-Thresholds` colouring line stretches, `-ClassName` and `-Style`, a full screen button.
- An error naming the data's columns when a column parameter matches none; "No data" for empty data
  (`-EmptyText`); a warning for parameters the chart type does not read.
- Chart types `polar`, `radialbar` and `bump`; `-Aggregate Sum | Avg | Count | Min | Max`.
- `-EventColumns`: only these columns of a row travel back with click and selection events.
- Corporate design: `-LightTheme`/`-DarkTheme` (hashtable or theme builder JSON) and CSS custom
  properties `--psu-chart-*`.
- Data straight from DataTables (DBNull as null), PowerShell objects, REST results and script blocks;
  column names matched without regard to case.
- Zoom (wheel, box, slider; on the value axis with `-ZoomAxis`), range selection (`-Brush`), linked
  charts (`-Group`), legend toggles, hover highlighting, toolbox with PNG, CSV and Excel export
  (`-ExportColumns` with titles and types).
- Events `-OnClick`, `-OnSelect`, `-OnZoom`, `-OnLegendChange` with `$EventData`.
- Light and dark theme following the app's switch; layout rules for narrow containers.
- Named formats (`-Format`, `-LabelFormat`): number, currency, percent, compact, bytes, duration, dates.
- Reference lines (`-MarkLine`: median, average, min, max or fixed values), second value axis,
  `-Stacked`, `-Normalize` (100 %), `-Horizontal`, `-LogScale`, `-NegativeColor`.
- Axis breaks (`-Breaks`, `-YBreaks`) and `New-UDEChartTimeBreak` for nights and weekends; small
  multiples (`-Facet`); sparklines (`-Sparkline`).
- `Set-UDEChartData` for live updates that keep zoom and hidden series.
- `-Options` with the full Apache ECharts option, merged over the generated one.

### Fixed

- Resizing waits for the next frame, so WebKit (Safari) no longer reports a ResizeObserver loop.
- Charts without a grid (funnel, treemap, pie, donut, sunburst, gauge, polar, radialbar, radar) keep
  their plot clear of title, toolbox and legend at every size: a legend that wraps over several lines
  (`-LegendType Plain`) no longer covers the lowest funnel stage, the toolbox no longer sits on a
  treemap, sunburst or funnel. Boxplots start below the toolbox as the other cartesian charts do.
- Labels inside funnel stages, pie slices, treemap tiles and sunburst rings take dark or white text,
  whichever contrasts more with the fill, so they stay readable on palettes with dark and light colours.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.5.0...HEAD
[0.5.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.4.0...PowerShellUniversal.Component.ECharts-v0.5.0
[0.4.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.3.1...PowerShellUniversal.Component.ECharts-v0.4.0
[0.3.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.3.0...PowerShellUniversal.Component.ECharts-v0.3.1
[0.3.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.2.0...PowerShellUniversal.Component.ECharts-v0.3.0
[0.2.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.1.0...PowerShellUniversal.Component.ECharts-v0.2.0
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.ECharts-v0.1.0
