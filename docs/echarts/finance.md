---
description: "Finance charts with New-UDEChart: a waterfall from revenue to result, and candlesticks from -Open, -Close, -Low and -High with volume in its own panel."
---

# Finance

`-Type waterfall` shows how steps (`-X`) change a total; steps named in `-Totals` show the running
total. Rising steps take `-PositiveColor`, falling ones `-NegativeColor` and totals `-TotalColor`
(defaults: `--psu-chart-rise`, `--psu-chart-fall` and the first palette colour,
[Themes](themes.md)). `-Type candlestick` takes `-Open`, `-Close`, `-Low`, `-High` per date and
`-Volume` in its own panel. Its x axis is a category axis that shows each value as sent, so pass
dates as text in the format readers should see, for example `.ToString('yyyy-MM-dd')`.

## Waterfall: from revenue to result

--8<-- "examples/waterfall-from-revenue-to-result.md"

## Candlestick with volume

--8<-- "examples/candlestick-with-volume.md"

