# Changelog

All notable changes to PowerShellUniversal.Component.ECharts. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.7.1] - 2027-01-01

### Added

- `--psu-chart-ground-opacity` sets how much the ground behind the text at a line covers.

### Fixed

- The text at a line from `-MarkLine`, such as a target or an average, can be read over bars and other lines.
- A switch to lines, bars or a stack in the toolbox stays when a window opens, the theme changes or new rows come. Restore undoes it.
- `Get-UDElement` still returns the last click, range and zoom of a chart after a window opened or the theme changed.
  After Restore, range and zoom are `$null`. A parallel chart shows all lines again after a window, so its range is `$null` too.
- `-Type gantt`: after a click, `$EventData.value` starts with the name of the lane instead of a date in 1970.
- `-Type candlestick`: the volume bars start at zero, so the smallest one is no longer missing.
- Excel export: in a column of type `boolean`, the texts `False` and `0` become FALSE instead of TRUE. Texts other than true, false and numbers stay text.
- `-Type matrix`: in a narrow chart, the last value of a cell stands above its line, so the line has the whole width of the cell.
- `-Type calendar`: with several years, a year with only a few days has weeks as wide as those of the other years, instead of filling the width.

## [0.7.0] - 2026-12-31

### Added

- A tree leaves as much room at its sides as its names need, so long names are no longer cut.
- The tooltip of a line in a graph also shows its `-EdgeLabel`.
- The names along the x axis go on up to three lines when that shows all of them.

### Changed

- Text is larger: 13 instead of 12 pixels in a wide chart, and 12 or 11 instead of 9 or 10 in a narrow one. Titles stay at 18 pixels, narrow ones are 16. With larger text, a long legend turns pages sooner. In a narrow chart with `-Facet`, long names below the small charts can touch; fewer `-FacetColumns` give them more room. Sizes an app sets in `-Options`, `-LightTheme` or `-DarkTheme` stay.
- **Breaking:** `--psu-chart-font-size` now says how large the normal text of the app is, and a chart's sizes follow from it.
    - Who is affected: apps that set it. With `14px`, labels are 13 instead of 14 pixels and titles 18 instead of 21.
    - What to do: nothing, or set a larger value, such as `15px`, to keep labels at 14 pixels.
- Values in the cells of a heatmap are as large as the cells allow, from 13 down to 8 pixels.
- Text, lines, tooltips and the accent have the colours of the other modules, in light and dark. The error text is readable in the dark theme too. Colours an app sets stay.
- Spaces between toolbox buttons, legend and plot follow the steps of the other modules. The buttons are 16 instead of 15 pixels.
- The value of a gauge stands below its scale and no longer touches the first and the last number.

### Fixed

- Texts on the lines of a layered graph (`-EdgeLabel`) stand on their lines, in one size at every width. They no longer hide names of nodes.
- The first name along the x axis is no longer cut at the edge of the chart.
- A treemap no longer cuts amounts, such as "€1…" for €19,312. An amount that does not fit is in the tooltip.
- Calendars of two years no longer run out of a low chart or into the colour scale, and their month names no longer touch.
- A matrix no longer breaks the names of its columns inside a word where they fit in a smaller size.
- Numbers below horizontal bars no longer overlap in a narrow chart.
- The price and the volume of a candlestick chart start at the same place.
- Long month names along a heatmap no longer run into each other; they turn when they do not fit.

## [0.6.1] - 2026-12-31

### Added

- `-ColorScale Blue`, `BlueOrange` or `BlueRed` sets the colours of a heatmap or calendar.
- `-ColorScaleMidpoint 10` says which value is neutral, such as 0 for deviations from a plan. Without it, the middle stays halfway.
- `--psu-chart-scale-low`, `-mid` and `-high` set these colours for all charts.

### Changed

- The default series colours are a new set of twelve, shared with the calendar and the Gantt chart. Colours an app sets stay.
- Colours repeat after twelve series, not nine. An app that sets only `--psu-chart-1` to `-9` gets three default ones after them ([#755](https://github.com/eizedev/powershell-universal-components/issues/755)).
- Rising and falling waterfall steps have a green and a red that readers with a red-green deficiency can tell apart.
- A cell of a heatmap without a value is empty instead of striped, so it does not look like a low value.
- Heatmaps and calendars go from light to dark blue. In the dark theme low values are dark and high ones light, no longer the other way round.
- The code behind `-ColorMap` is now shared with the calendar; charts look and behave as before.

### Fixed

- The values `-DataLabels` writes into a heatmap take dark or light text to suit each cell (`--psu-chart-fill-text-dark`, `-light`).
- The names in a treemap and a sunburst suit the colour they stand on. Dark text could stand on a dark tile when the data was not sorted by size.
- Labels on bars, slices, tiles and rings also suit a colour given as a name, with `hsl()` or translucent, such as `yellow` in `-ColorMap`.

## [0.6.0] - 2026-12-29

### Added

- One chart can take its own `--psu-chart-*` values, by `-ClassName` or `-Style`, also a trend colour per mode ([#716](https://github.com/eizedev/powershell-universal-components/issues/716), [#520](https://github.com/eizedev/powershell-universal-components/issues/520)).

### Changed

- **Breaking:** the module supports PowerShell Universal 2026.3 and 2027.1, no longer 2026.2 ([compatibility](https://powershell-universal-components.eize.dev/compatibility/#psu)).
  - Who is affected: a server with PowerShell Universal 2026.2. The module still loads there, but nobody tests it.
  - What to do: update PowerShell Universal to 2026.3 or later, or stay on version 0.5.1 of this module, which gets no more fixes.
- `-NoToolbox` is now called `-NoToolbar`, as in the other modules. The old name keeps working.
- `--psu-chart-*` values set on a part of the page, not on `:root`, now reach the charts in it. They had no effect before ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).

### Fixed

- The formats `date`, `datetime` and `time` show a number that is no date, such as .NET ticks, as it is. It kept the whole chart from showing.
- A format with more than 20 decimals, such as `number:101`, shows 20. It kept the whole chart from showing.
- A date without a time, such as `2026-12-29`, no longer shows one day early west of Greenwich, also in `-MarkArea` and `-Breaks` ([#731](https://github.com/eizedev/powershell-universal-components/issues/731), [#746](https://github.com/eizedev/powershell-universal-components/issues/746)).
- The XLSX export makes a date only of a date value or a text such as `2026-11-03`. `Phase 2`, `03.11.2026` and dates before March 1900 stay text ([#673](https://github.com/eizedev/powershell-universal-components/issues/673)).
- In an exported column of numbers, blanks, `0x1F` and more than 15 digits stay text. `007` does unless the column has a number type ([#586](https://github.com/eizedev/powershell-universal-components/issues/586)).
- In the CSV export, a `format` of `-ExportColumns` leaves a value it cannot read as it is. `0x1F` became 31 and `Phase 2` a date.
- `-TooltipMode` works in a command of another module that copies the parameters of `New-UDEChart` ([#519](https://github.com/eizedev/powershell-universal-components/issues/519)).
- A `candlestick` chart shows `[datetime]` values in `-X` as dates instead of `2026-08-10T00:00:00.0000000`, and follows `-XFormat` ([#423](https://github.com/eizedev/powershell-universal-components/issues/423)).
- A `candlestick` chart with `-Zoom Inside` has no slider, and one with `-Zoom Slider` no wheel zoom ([#560](https://github.com/eizedev/powershell-universal-components/issues/560)).
- The slider of a `candlestick` chart without `-Volume` no longer covers the dates.

## [0.5.1] - 2026-12-23

### Fixed

- **Security:** in the CSV export, a text can no longer call a function, start a program or read a file when split at a comma, `;`, `|` or tab ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- The CSV export adds a `'` in more places: inside or at the end of some texts, and before a formula that follows blanks ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- A number in a text column, such as `-5` or `+49 30 1234567`, no longer gets a leading `'` in the CSV export ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- The CSV export writes numbers with the digits 0 to 9 and a plain `-` in every language, so that programs read them as numbers.
- The CSV export writes small numbers with up to 15 significant digits, and one below 0.0000000001 no longer becomes 0.
- A CSV export of one column puts a value such as `1,5` in quotes, so that programs do not split it.
- **Security:** in a `candlestick` chart, an object in the `-X` column can no longer make a reader's browser request an address from the data.
- The CSV and XLSX exports leave out invisible characters that change the text direction.
- An XLSX export opens in Excel with a text longer than 32,767 characters, which is cut, and with an infinite number.
- An XLSX export leaves out characters Excel refuses, so that Excel opens it.
- A sheet name Excel refuses, such as `History`, is changed in the XLSX export.
- The toolbox no longer lies over the plot or its labels: with a toolbox, plots start up to 27 px lower, and always below a subtitle ([#409](https://github.com/eizedev/powershell-universal-components/issues/409)).

## [0.5.0] - 2026-12-12

### Added

- `-Type pareto` with `-ParetoThreshold` and `-ParetoStyle` ([#368](https://github.com/eizedev/powershell-universal-components/issues/368)).
- `-Trend MovingAverage` with `-TrendWindow`, and `-TrendStyle` for trend lines ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
- `Set-UDEChartData -Append` and `-MaxRows` ([#369](https://github.com/eizedev/powershell-universal-components/issues/369)).
- `-NarrowWidth`, `-TinyWidth` and `-TotalColor` ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- Theme properties for text on fills, waterfall steps, shading, fullscreen background, errors ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)),
  trend lines ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)), pareto charts ([#368](https://github.com/eizedev/powershell-universal-components/issues/368)) and the `-Facet` title gap ([#362](https://github.com/eizedev/powershell-universal-components/issues/362)).

### Changed

- **Breaking:** the legend name of a `-Trend Linear` line follows `-Locale` or the browser's language
  ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
  - Who is affected: an app with a `-ColorMap` entry or an `-OnLegendChange` handler that names a trend line, in a
    language whose text is not "trend", such as "Sales (tendance)" in French instead of "Sales (trend)".
  - What to do: name the trend line in that language, set `-TrendName`, or set `-Locale en-US` to keep the English name.
- `-Options` wins over the narrow layout at every width ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- A series id set with `-Options` becomes the start of the series' id ([#385](https://github.com/eizedev/powershell-universal-components/issues/385)).
- Waterfall totals, gauge arcs without `-Thresholds`, "no data" text, funnel label lines, axis breaks and gantt bar text take
  theme colours instead of fixed ones ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- `-XTitle` at the end of an upright x axis takes at most 30 % of the chart's width ([#397](https://github.com/eizedev/powershell-universal-components/issues/397)).
- With `-Title` and `-SecondaryY` the plot starts one row lower ([#388](https://github.com/eizedev/powershell-universal-components/issues/388)).
- `-Facet` cells sit lower to make room for their titles ([#362](https://github.com/eizedev/powershell-universal-components/issues/362)).

### Fixed

- Live updates no longer redraw the whole line ([#385](https://github.com/eizedev/powershell-universal-components/issues/385)).
- A chart that started with `-Data @()` no longer breaks on a theme switch ([#404](https://github.com/eizedev/powershell-universal-components/issues/404)) or keeps "No data" ([#405](https://github.com/eizedev/powershell-universal-components/issues/405)).
- Toolbox and sizes come back when a chart grows wider again ([#395](https://github.com/eizedev/powershell-universal-components/issues/395)).
- The zoom slider no longer covers the axis labels after a redraw ([#399](https://github.com/eizedev/powershell-universal-components/issues/399)).
- Data from `Set-UDEChartData` stays on a light/dark switch ([#369](https://github.com/eizedev/powershell-universal-components/issues/369)).
- Trend lines keep their look with the toolbox's switches and in sparklines ([#367](https://github.com/eizedev/powershell-universal-components/issues/367)).
- `-Trend Linear` draws its line above 20000 points.
- `-Facet` titles no longer overlap the axis ([#362](https://github.com/eizedev/powershell-universal-components/issues/362)).
- `-Facet` with `-Stacked` stacks each cell on its own.
- `-Facet` with `-OnClick` sends the clicked row ([#383](https://github.com/eizedev/powershell-universal-components/issues/383)).
- `-Horizontal` works with `-Facet` and `-SecondaryY` ([#374](https://github.com/eizedev/powershell-universal-components/issues/374)).
- `-SecondaryY` with `-Facet` draws on its own axis ([#375](https://github.com/eizedev/powershell-universal-components/issues/375)).
- The examples of `Set-UDEChartData` no longer use a Windows-only cmdlet ([#425](https://github.com/eizedev/powershell-universal-components/pull/425)).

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

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.7.0...HEAD
[0.7.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.6.1...PowerShellUniversal.Component.ECharts-v0.7.0
[0.6.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.6.0...PowerShellUniversal.Component.ECharts-v0.6.1
[0.6.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.5.1...PowerShellUniversal.Component.ECharts-v0.6.0
[0.5.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.5.0...PowerShellUniversal.Component.ECharts-v0.5.1
[0.5.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.4.0...PowerShellUniversal.Component.ECharts-v0.5.0
[0.4.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.3.1...PowerShellUniversal.Component.ECharts-v0.4.0
[0.3.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.3.0...PowerShellUniversal.Component.ECharts-v0.3.1
[0.3.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.2.0...PowerShellUniversal.Component.ECharts-v0.3.0
[0.2.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts-v0.1.0...PowerShellUniversal.Component.ECharts-v0.2.0
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.ECharts-v0.1.0
