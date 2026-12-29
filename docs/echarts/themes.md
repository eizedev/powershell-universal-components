---
description: "Themes of New-UDEChart: light and dark with the app, an ECharts theme per mode, CSS custom properties shared with the pivot report, fixed colours per category and their order."
---

# Themes and corporate design

Light and dark follow the app's theme switch (`-Theme Auto`); `-Theme Light` or `Dark` pins one.
The zoom, the series hidden in the legend and a brushed range stay when the theme switches.
`-Palette` sets the series colours, `-Decal` adds patterns for colour-blind readers and print (off by
default). The default palette is not checked for contrast. The charts on this site follow its
light/dark switch the same way.

A corporate design comes in two ways, both optional.

## An ECharts theme per mode

`-LightTheme` and `-DarkTheme` take a hashtable or the path of a theme JSON file as the
[Apache ECharts theme builder](https://echarts.apache.org/en/theme-builder.html) downloads it
("Download theme", then JSON; the builder's project export is a different format). It is merged over
the module's own theme: what it sets wins, the rest stays (so a palette-only theme keeps the readable
axes).

--8<-- "examples/corporate-design.md"

For every chart of an app:

```powershell
$PSDefaultParameterValues['New-UDEChart:LightTheme'] = "/path/on/the/psu/server/corporate-light.json"
$PSDefaultParameterValues['New-UDEChart:DarkTheme'] = "/path/on/the/psu/server/corporate-dark.json"
```

## CSS custom properties

These properties are the one theme contract of all modules in this repository: an app's stylesheet
sets them once, and the charts and the [pivot report](../pivot/themes.md) both follow. A property that
is not set leaves the module's own default.

| Property | ECharts charts | Pivot report | One ECharts chart |
| --- | --- | --- | --- |
| `--psu-chart-1` ... `--psu-chart-12` | the N-th series colour; positions without a property keep theirs | 1 to 8: series colours of its chart | `-Palette`, `-ColorMap` |
| `--psu-chart-text` | text | text | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-muted` | secondary text (axis labels and names, subtitles) | secondary text, chart labels | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-axis` | axis lines and ticks | borders of controls and panels, chart axes | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-grid` | split lines | lines between table cells, chart grid lines | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-tooltip` | tooltip background | - | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-tooltip-border` | tooltip border | - | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-accent` | accent (toolbox buttons, selections) | primary buttons, focus ring, highlights | `-LightTheme`, `-DarkTheme` |
| `--psu-chart-font-size` | base text size, see below | - | `-Options` only |
| `--psu-chart-fill-text-dark` | text on light fills (pie, funnel, treemap, sunburst, stacked bars, gantt bars) | - | `-Options` only |
| `--psu-chart-fill-text-light` | text on dark fills | - | `-Options` only |
| `--psu-chart-rise` | rising waterfall steps | - | `-PositiveColor` |
| `--psu-chart-fall` | falling waterfall steps | - | `-NegativeColor` |
| `--psu-chart-shade` | `-Band`, `-MarkArea` without a colour, axis breaks | - | `-MarkArea` `color`; else `-Options` only |
| `--psu-chart-shade-border` | edge of axis breaks | - | `-Options` only |
| `--psu-chart-fullscreen-background` | behind a chart on the whole screen (default: the page's background) | - | app-wide only |
| `--psu-chart-error` | the text of an error shown in place of a chart | - | app-wide only |
| `--psu-chart-trend-color` | colour of every `-Trend` line; unset, a moving average takes its series' colour | - | `-TrendStyle` `Color` |
| `--psu-chart-trend-width` | line width of `-Trend` lines in `px`, a bare number or `rem`/`em` of the root font size, up to 20 px after conversion, else left out (default 1.5) | - | `-TrendStyle` `Width` |
| `--psu-chart-trend-dash` | `-Trend` lines: `solid`, `dashed` (default), `dotted`, or dash and gap lengths in px (`6 3`) | - | `-TrendStyle` `Dash` |
| `--psu-chart-facet-title-gap` | room between a `-Facet` cell's title and the top label of its value axis (default `6px`) | - | `-Options` only |
| `--psu-chart-axis-name-max` | the most of the chart's width `-XTitle` at the end of the x axis takes, as a percentage from `0%` to `100%` (default `30%`); a longer name ends in an ellipsis | - | `-Options` only |
| `--psu-chart-pareto-line-color` | `-Type pareto`: colour of the cumulative share line and its points (default: the text colour) | - | `-ParetoStyle` `LineColor` |
| `--psu-chart-pareto-line-width` | its width in `px`, up to 20 (default 2) | - | `-ParetoStyle` `LineWidth` |
| `--psu-chart-pareto-line-dash` | its line type, as `--psu-chart-trend-dash` (default `solid`) | - | `-ParetoStyle` `LineDash` |
| `--psu-chart-pareto-symbol-size` | the size of its points in `px`, up to 40 (default 6) | - | `-ParetoStyle` `SymbolSize` |
| `--psu-chart-pareto-threshold-color` | colour of the reference line at `-ParetoThreshold` (default: the muted colour) | - | `-ParetoStyle` `ThresholdColor` |
| `--psu-chart-pareto-threshold-width` | its width in `px`, up to 20 (default 1) | - | `-ParetoStyle` `ThresholdWidth` |
| `--psu-chart-pareto-threshold-dash` | its line type, as `--psu-chart-trend-dash` (default `dashed`) | - | `-ParetoStyle` `ThresholdDash` |
| `--psu-chart-pareto-dim-opacity` | opacity of the bar fill after the threshold, 0 to 1 (default 0.5); value labels keep theirs | - | `-ParetoStyle` `DimOpacity` |

The [event calendar](../eventcalendar/themes.md) reads `--psu-chart-1` ... `--psu-chart-12`, `-text`,
`-muted`, `-grid`, `-accent` and `-font-size` too, under its own `--psu-calendar-*` properties. The
[survey form](../survey/themes.md) reads `-accent`, `-text`, `-muted`, `-grid`, `-error` and `-font-size`, under its `--psu-survey-*` properties. The
[media components](../media/themes.md) read `-accent`, `-text`, `-muted`, `-grid`, `-rise`, `-fall` and `-font-size`, under their `--psu-media-*` properties. The
[Gantt chart](../gantt/themes.md) reads `-accent`, `-text`, `-muted`, `-grid`, `-font-size` and the series colours, under its `--psu-gantt-*` properties.
A [tour](../tour/themes.md) reads `-accent`, `-text`, `-muted` and `-font-size`, under its `--psu-tour-*` properties.
A [barcode](../barcode/themes.md) reads the same four for its frame and buttons, under its `--psu-barcode-*` properties.

"One ECharts chart" names the parameter that sets the same for a single chart and wins over the
property. `-LightTheme` and `-DarkTheme` reach the colours through the ECharts theme, which the
module's own drawings, such as the "no data" text, do not read. The other properties are app-wide by
design:

- "`-Options` only": no parameter of its own, but `-Options` reaches the ECharts option the property
  sets.
- "app-wide only": the chart draws it outside ECharts, so `-Options` cannot reach it either.

Of the two text colours on fills, each label takes the one with the better contrast to its fill; a
`label.color` set in `-Options` for a series or an item wins. The "no data" text and the lines to
funnel labels outside their stages take `--psu-chart-muted`; waterfall totals and a gauge's arc
without `-Thresholds` take the first palette colour. The two text colours on fills take `#rgb`,
`#rrggbb`, `rgb()` or `rgba()`, which the contrast check reads; anything else keeps their default.
The rise, fall, shade, full-screen and error tokens take any CSS colour ECharts draws (also names
and `hsl()`). Of `-LightTheme` and `-DarkTheme`, only the palette and the text colour reach these
colours, not their other keys.

The `--psu-chart-pareto-*` widths and sizes take `px`, a bare number, or `rem` and `em`, which count
against the page's root font size (`html`), as `--psu-chart-font-size` does.

Set them per mode:

```css
:root { --psu-chart-1: #003b6f; --psu-chart-2: #f28c28; --psu-chart-text: #1f2430; }
:root[data-theme="dark"] { --psu-chart-1: #6fa8dc; --psu-chart-2: #f6b26b; --psu-chart-text: #e6e9ef; }
```

`--psu-chart-font-size` sets the base text size of every chart (ECharts' own is 12 px), in `px`, a bare
number or `rem`/`em`, between 8 and 32 px. Axis labels, legend, data labels, tooltips and titles grow
or shrink by the same factor (14 px: titles 21 px instead of 18), also the smaller sizes of narrow
charts ([Layout](layout.md)):

```css
:root { --psu-chart-font-size: 14px; }
```

`--psu-chart-facet-title-gap` takes a length the same way (px, rem, em or a bare number of px), from 0 to 64 px; a value it cannot read or outside that range keeps the default of 6 px. The title band above each
`-Facet` cell grows with the cell title's text and with the value axis labels, so title and labels stay
apart at any base size.

`--psu-chart-axis-name-max` takes only a percentage from `0%` to `100%` (`.5%` reads as `0.5%`); any
other value keeps the default of 30 %. `0%` leaves no room and hides the name. The name takes at
most half of the width right of the grid's left margin; the plot keeps the rest, minus the y labels.

The properties are read from the page root (`:root`), so they apply to every chart of the app. An app
sets them in its stylesheet (`New-UDApp -Stylesheets`, see
[Pivot themes](../pivot/themes.md#adding-the-stylesheet-to-an-app)), or on the page with
`New-UDHtml -Markup '<style>:root { --psu-chart-font-size: 14px; }</style>'`.

Charts already drawn follow a `<style>` or stylesheet `<link>` that is added, removed or rewritten
later, and switch with the `data-theme` or a `class` of `<html>`. They do not see:

- rules added by script (`insertRule`, `adoptedStyleSheets`)
- an inline `style` on `<html>` or a class on `<body>`
- a change of a stylesheet's `media` or `disabled`
- the browser's own light or dark setting

The properties apply to the whole page, so this site shows no live example of them (it would restyle
every chart here). The pivot report reads the same properties, so one stylesheet themes both:
[Pivot themes and corporate design](../pivot/themes.md).

## Fixed colours per category

Palette colours go by position, so a category's colour depends on which categories the data has.
`-ColorMap` fixes a colour per name, for every chart type: series names (`-Y` columns, `-GroupBy`
values, gantt groups) and data item names (pie, donut and funnel slices, treemap and sunburst nodes at
every level, sankey and graph nodes, radar areas, the rings of a radial bar with one `-Y`). Names match
without regard to case; categories not in the map keep the palette. Two colours give one per mode
(light, dark).

--8<-- "examples/fixed-colours-per-category.md"

Colours are hex, `rgb()`, `rgba()`, `hsl()`, `hsla()` or CSS names; anything else is refused. A name
that no category of the data has gives a warning that lists the categories. Labels on a mapped fill
(funnel, pie with inside labels, treemap, sunburst) take the text colour with the better contrast to it.

Without a map, palette colours follow the order of the series or items:

| Types | Order |
| --- | --- |
| line, area, step, bar, scatter, boxplot, gantt, parallel, themeriver, polar, radialbar, pareto with `-GroupBy` | `-GroupBy` values in natural order (P1, P2 ... P10), independent of the row order |
| the same types without `-GroupBy` | the `-Y` columns as given (pareto: its one series) |
| pie, donut, funnel, treemap, sunburst, radar, bump, sankey, graph; radialbar with one `-Y` | first appearance in the rows |
| matrix | the `-GroupBy` columns in first appearance |

## One chart's look

Besides `-Theme`, `-LightTheme`, `-DarkTheme` and `-Decal` (see above),
the parameters that style a single chart come in four shapes:

| Shape | Parameters |
| --- | --- |
| a colour per part | `-PositiveColor`, `-NegativeColor` and `-TotalColor` (waterfall); `-Palette` and `-ColorMap` |
| a hashtable whose keys are the property names without the `--psu-chart-<group>-` prefix | `-TrendStyle @{ Dash = 'dotted' }`, `-ParetoStyle @{ LineColor = '#2e7d32' }` |
| a layout by name | `-GaugeStyle` (`Progress`, `Ring`, `Grade`), `-EventStyle` (`Auto`, `Lanes`, `Grid`) |
| CSS of the chart's outer element | `-Style @{ marginTop = '8px'; border = '1px solid #ccc' }` |

An unknown key or an invalid value in `-TrendStyle` or `-ParetoStyle` gives a warning and is left out. What
no parameter sets goes through [`-Options`](options.md).

## Order

The module's theme, then the CSS properties, then `-LightTheme`/`-DarkTheme`, then `-Palette`,
`-ColorMap` and `-Options` of the single chart. The chart's background always stays transparent (it sits on the card),
so a theme's `backgroundColor` has no effect. CSS properties follow the page's mode, also for a chart
pinned with `-Theme Light` or `Dark`, and are read when the chart is created, when the mode changes and
when a stylesheet changes (see above).

The lines of `-Trend` take colour, width and dash from the first that sets them:

1. `-TrendStyle` of the chart (`Color`, `Width`, `Dash`)
2. `-Options` of the chart
3. `--psu-chart-trend-color`, `--psu-chart-trend-width`, `--psu-chart-trend-dash`
4. the module's default: dashed, 1.5 px, a moving average in its series' colour

For the line and the reference line of a Pareto chart a chart's own `-ParetoStyle` wins, then
`-Options`, then the `--psu-chart-pareto-*` properties, then the defaults
([Bars](bars.md#pareto-the-few-causes-behind-most-of-the-total)).
