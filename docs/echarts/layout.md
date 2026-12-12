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
labels under the nodes, and its nodes stay round in a narrow or a wide chart; radial bar names keep
clear of the rings' round ends.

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

With `--psu-chart-font-size` ([Themes](themes.md)) these
sizes follow the app's base size by the same factor, and title, legend and labels keep their room when
the text grows. The first and last label of a time axis are aligned inwards, so a tick at the edge of a
narrow chart is not cut.

In a row of a flex container (`New-UDStack -Direction row`), the items share the row with
`-Style @{ flex = '1 1 0'; minWidth = 0 }` on their `New-UDPaper`.
