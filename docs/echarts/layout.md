---
description: "Size and place of New-UDEChart: -Height, -Width, -Id, -ClassName and -Style, a chart that follows its container, and where the plot, legend and toolbox sit in charts without axes."
---

# Layout

`-Height` (default `400px`, also `100%` inside a container with a fixed height) and `-Width` (default:
the container's width) size the chart; `-Id`, `-ClassName` and `-Style` work as on PSU's own
components.

The chart follows its container's size, also when it was created hidden and shown later: tested in
`New-UDStack`, `New-UDGrid`, `New-UDPaper`, `New-UDTabs` (with and without `-RenderOnActive`),
`New-UDExpansionPanel`, `Show-UDModal` and `New-UDDynamic -AutoRefresh` (showcase page "Layouts").

Charts without a grid (funnel, treemap, pie, sunburst, gauge, polar, radialbar, radar, layered graph)
place their plot below the title and toolbox and above the legend for the size they have, also when a
plain legend wraps in a narrow container; a position or size set in `-Options` (`top`, `bottom`,
`left`, `right`, `center`, `radius`) wins. A layered graph keeps room for its largest node and the
labels under the nodes, and its nodes stay round in a narrow or a wide chart. A text on a line (`-EdgeLabel`)
that is longer than the line is left out; the tooltip of the line shows it. Radial bar names keep clear of the rings' round ends. A tree leaves
as much room at its sides as its first and its last names need, up to 40 % of the width each.

The names along the x axis all stand below their bars where they fit, on up to three lines broken at spaces.
Where they do not fit, a heatmap and a waterfall turn them, and other charts leave some out. `rotate` or `interval`
in the `axisLabel` of `-Options` wins.

A treemap shows an amount only where it fits whole, and shortens a text without a number that is too long; the tooltip has both.
A matrix makes the names above its columns smaller, down to 11 px, before a word breaks. In narrow cells
the last value stands above its line, and a value too long for its cell is only in the tooltip. Calendars of several
years share the height of the chart: their days get lower, and months without room for their short name show
its first letter. Give a chart with many years a larger `-Height`: the last years are cut off when it is too low.

In a narrow container the charts use smaller text and hide what does not fit. Two widths of the
chart itself, not of the window, set the rules:

| Parameter | Default | `0` |
| --- | --- | --- |
| `-NarrowWidth` | 520 px | no narrow rules above `-TinyWidth` |
| `-TinyWidth` | 360 px | no tiny rules |

- At or below `-NarrowWidth`, text, margins and the legend get smaller, toolbox buttons that need
  room go and pie slices show percentages inside. At or below `-TinyWidth`, value labels and the
  toolbox go too.
- A tiny chart always gets the narrow rules too, also with a `-TinyWidth` above `-NarrowWidth`.
  To turn every rule off, set both to `0`.
- A chart that grows wider again gets all of it back.
- What `-Options` sets wins at every width, so a legend, title, grid, label or radius set there stays
  on a phone. `-Legend` keeps its place on a narrow pie.
- `-XTitle` at the end of the x axis of an upright chart keeps its room at every width: up to 30 % of
  the chart's width, and at most half of the width right of the plot's left margin. A longer name
  ends in an ellipsis. `--psu-chart-axis-name-max` on [Themes](themes.md) sets the share, and `0%`
  hides the name.

--8<-- "examples/phone-layout-from-a-wider-width.md"

## Text { #text }

| Text | Wide chart | Narrow chart |
| --- | --- | --- |
| tooltip | 14 px | 14 px |
| axis labels, legend, data labels | 13 px | 12 px, or 11 px where names stand close together, such as in a gauge or a tree; in a tree down to 8 px, so that fewer names cover each other |
| title | 18 px | 16 px |
| the value of a gauge | 24 px | 18 px |
| values in the cells of a heatmap or a narrow matrix | as large as the cell allows, from 13 down to 8 px | the same |

A size set in `-Options`, `-LightTheme` or `-DarkTheme` stays as it is at every width. One in their `textStyle` goes for
all texts of the chart but titles, the years beside a calendar, tooltips and the value of a gauge. With `--psu-chart-font-size`
([Themes](themes.md)) all of them follow the app's text size, except sizes set in a theme, and title, legend and labels keep their room when
the text grows.

The first and last label of a time axis are aligned inwards, so a tick at the edge of a
narrow chart is not cut.

In a row of a flex container (`New-UDStack -Direction row`), the items share the row with
`-Style @{ flex = '1 1 0'; minWidth = 0 }` on their `New-UDPaper`.
