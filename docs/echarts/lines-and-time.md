---
description: "Lines and time with New-UDEChart: time axis with zoom, steps, theme river, second axis, log scale, bands, marked windows, reference lines, pins, trends, moving averages and forecasts, axis breaks and business hours."
---

# Lines and time

`-Type line`, `area` or `step`; `themeriver` shows how a mix of `-GroupBy` values changes over time.
A date column on `-X` gives a time axis with zoom; `-Smooth` smooths the lines, `-SecondaryY` puts
named series on a second axis, `-LogScale` makes the value axis logarithmic, `-Band Low, High` shades
a range around a line, `-MarkArea` marks a time window.

## Time axis with zoom and a reference line

--8<-- "examples/time-axis-with-zoom-and-a-reference-line.md"

## Temperature of six cities

--8<-- "examples/temperature-of-six-cities.md"

## Values that change in steps

--8<-- "examples/values-that-change-in-steps.md"

## A changing mix over time (theme river)

--8<-- "examples/a-changing-mix-over-time-theme-river.md"

## Reference lines and pins

`-MarkLine 'median', 'average'` per series, or fixed lines: `@{ value = 48; name = 'SLA'; color = '#e53935' }`
(`axis = 'x'` for a vertical line). With several series, the label of the higher line of a statistic
sits above it and the lower one's below, so the labels of close lines do not overlap.

`-MarkPoint 'max', 'min'` pins those values on every series; `@{ x = 'Thu'; y = 306; label = 'Outage' }`
pins one point (add `series = 'Mail'` for another series than the first).

`-MarkArea @{ from = 'W04'; to = 'W06'; name = 'Release' }` shades a range behind the series. On a
category axis it covers its categories whole, on every chart type; `from = to` shades one category.
The range does not react to the mouse. On bars, and on a value or time axis, it belongs to the first
series: hidden through the legend, that series takes the range along. The other keys are in the help
of `-MarkArea`.

## Pins on single values

--8<-- "examples/pins-on-single-values.md"

## Trends and forecasts

`-Trend` adds a dashed line per series (not to horizontal bars or `-Normalize`); `-TrendName` names
it in the legend.

`-Trend Linear` draws the least-squares line. On a time or value axis, `-Forecast 6` continues it six
steps of the data, and `-TrendTarget 100` continues it until it reaches 100 and marks the date - when a
datastore is full or a licence count is used up.

`-Trend MovingAverage` draws each point as the mean of the last `-TrendWindow` points with a value
(2 to 10000, default 5), from the n-th point on: it evens out a weekly rhythm or noisy samples. A
series with fewer points than the window gets no line. It has the colour of its series and shows in
the tooltip; the legend calls it "Logins (7-point average)" in the chart's language.

The average runs in the order of x on a time or value axis, and in category order on a category
axis, with a gap where a category has no value; an average that stands alone between two gaps shows
as a dot. It averages each series' own values: with `-Stacked` it is not stacked onto the series
below.

`-Forecast` and `-TrendTarget` apply to Linear only, `-TrendWindow` to MovingAverage only: the other
gives a warning, as `-TrendStyle` below does without `-Trend`.

`-TrendStyle` styles every trend line of the chart, in every `-Facet` cell, with the keys `Color`,
`Width` (more than 0, up to 20 px) and `Dash` (`solid`, `dashed`, `dotted`, or dash and gap lengths
such as `'6 3'`), in any case. `Color` takes `#e53935`, `rgb(...)` or a colour name; names are not
checked. A `rem`/`em` width is checked in the browser after conversion with the page's root font
size; above 20 px it is left out there. An unknown key or an invalid value gives a warning and is left out. Without it, `-Options` styles single trend lines, and the app's
stylesheet styles all of them ([`--psu-chart-trend-*`](themes.md#css-custom-properties)); the order is
in [Themes](themes.md#order). In `-Options`, the trend lines come after the data series, in each cell:
with two `-Y` columns, the third and fourth series. That position counts every series the chart has,
also those of `-Band` and each `-GroupBy` value, so it moves with the data; `-TrendStyle` is the stable way.

```powershell
New-UDEChart -Data $logins -Type line -X Day -Y Windows, Linux -Trend MovingAverage -TrendStyle @{
    Width = '0.2rem'; Dash = 'dotted'
}
```

The toolbox's line, bar and stack switches leave trend lines as they are.

## Trend to a limit: when is the datastore full?

--8<-- "examples/trend-to-a-limit-when-is-the-datastore-full.md"

## Weekly rhythm smoothed: a 7-point average

--8<-- "examples/weekly-rhythm-smoothed-a-7-point-average.md"

## Axis breaks

`New-UDEChartTimeBreak` cuts nights and weekends out of a time axis, so business hours fill the chart;
`-YBreaks @{ start = 120; end = 1750 }` keeps small bars readable next to one huge one.

## Business hours only

--8<-- "examples/business-hours-only.md"

