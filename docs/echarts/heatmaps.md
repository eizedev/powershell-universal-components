---
description: "Heatmaps and calendars with New-UDEChart: two category columns and a value with a colour scale, and one calendar per year of the days with data."
---

# Heatmaps and calendars

`-Type heatmap` takes two category columns (`-X`, `-Y`) and a `-Value`, with a colour scale from
`-Min` to `-Max`; `-Type calendar` draws one calendar per year, limited to the days with data.

## Weekday x hour

--8<-- "examples/weekday-x-hour.md"

## Calendar

--8<-- "examples/calendar.md"

## Colours { #colours }

| `-ColorScale` | For |
| --- | --- |
| `Blue` (default) | amounts, from few to many: tickets per hour |
| `BlueRed` | values with two directions: temperatures |
| `BlueOrange` | the same, where red would look like an error: over or under the plan |

`BlueRed` and `BlueOrange` have a neutral colour in the middle. It is halfway between the lowest and the
highest value, until `-ColorScaleMidpoint` says which value is neutral. The same distance from that value has
the same strength on both sides. `-ColorScaleMidpoint` alone uses `BlueRed`, or the colours the app's
stylesheet or theme sets. A theme's colours need a middle colour of their own.

--8<-- "examples/a-neutral-temperature.md"

`-DataLabels` writes the values into the cells of a heatmap, dark or light to suit each cell. A value left out
with the handles of the scale disappears with its cell. Where `-Options` or a theme sets an `outOfRange`, that look
stays and ECharts chooses the text colour. An app's stylesheet sets other default colours
([Themes](themes.md#properties)), and `-Options` any `visualMap` of ECharts, for example fixed steps, for
which ECharts chooses the text colour. A cell without a value stays empty.

