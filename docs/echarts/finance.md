---
description: "Finance charts with New-UDEChart: a waterfall from revenue to result, and candlesticks from -Open, -Close, -Low and -High with volume in its own panel."
---

# Finance

`-Type waterfall` shows how steps (`-X`) change a total; steps named in `-Totals` show the running
total. Rising steps take `-PositiveColor`, falling ones `-NegativeColor` and totals `-TotalColor`
(defaults: `--psu-chart-rise`, `--psu-chart-fall` and the first palette colour,
[Themes](themes.md)). `-Type candlestick` takes `-Open`, `-Close`, `-Low`, `-High` per date and
`-Volume` in its own panel. The candles stand side by side, so days without trading leave no gap.
A `[datetime]` in `-X` shows as a date in the chart's language, with the time when the values have
one; `-XFormat` sets another [format](formats.md). A text shows as sent. Without `-Zoom`, the chart
has a slider and zooms with the mouse wheel.

## Waterfall: from revenue to result

--8<-- "examples/waterfall-from-revenue-to-result.md"

## Candlestick with volume

--8<-- "examples/candlestick-with-volume.md"

