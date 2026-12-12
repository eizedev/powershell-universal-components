---
description: "Bar charts with New-UDEChart: one or more -Y columns or -GroupBy, stacked, to 100 %, horizontal and sorted, value labels, negative values in their own colour, and Pareto charts."
---

# Bars

`-Type bar` with one or more `-Y` columns or `-GroupBy` for one series per group. `-Stacked` stacks the
series, `-Normalize` stacks them to 100 %, `-Horizontal` turns the bars, `-DataLabels` writes the
values on them, `-NegativeColor` colours negative values. A bar chart can switch to lines or stacks
from its toolbox. `-Type pareto` ranks categories and shows how few of them make up most of the total.

## Horizontal and sorted

--8<-- "examples/horizontal-and-sorted.md"

## Shares of 100 % per category

--8<-- "examples/shares-of-100-per-category.md"

## Negative values

--8<-- "examples/negative-values.md"

## Pareto: the few causes behind most of the total

`-Type pareto` draws the categories of `-X` as bars, largest first; equal values keep the order of
their first row. A line shows the cumulative share of the total on a right axis from 0 to 100 %, and
a reference line marks `-ParetoThreshold` (1 to 99, default 80). The bars after the category whose
cumulative share reaches the threshold are dimmed. The legend names the bars and the line.

--8<-- "examples/the-few-causes-behind-most-tickets.md"

- `-Y` is the value of each row; rows with the same category combine with `-Aggregate` (`Count`
  counts rows, without it the last row wins). With no value column (no `-Y` and no numeric column)
  the rows are counted. The shares are always shares of the sum of the bars, also with
  `-Aggregate Avg`, `Min` or `Max`. `-Format` applies to the values in axis and tooltip.
- `-GroupBy` stacks the bars per group. Categories are ranked by their total; the line runs on the
  totals.
- `-Horizontal` puts the largest category on top and the cumulative share on an axis above the bars.
  `-SecondaryTitle` names the share axis.
- A category with a negative value is left out, and a note below the plot says how many. When all
  values are 0, the bars stand without line and dimming.
- The tooltip shows the category, its value (each group's with `-GroupBy`, and the total), its share
  and its cumulative share. It always covers the whole category: `-TooltipMode Item` and `Axis` do not
  change it, `None` hides it. With `-TooltipTemplate` or `-TooltipColumns` the bars' rows take the place
  of the values; total and shares stay below them.
- `-MarkLine` statistics belong to the bars, not to the line. The toolbox has no line, bar or stack
  switch for this type.
- A click on a bar sends the category's first row as `$EventData.row` (with `-GroupBy`: of the
  category and group). `$EventData.dataIndex` is the rank, 0 for the largest bar.
- CSV and Excel export the rows of `-Data` as given, not the ranked categories.
- Axis names stay clear of the tick labels: `-XTitle` sits centred below the category labels; with
  `-Horizontal`, `-YTitle` sits centred below the value axis, `-SecondaryTitle` centred above the share
  axis, and `-XTitle` above the top of the category axis, on a row of its own.
- With `-GroupBy -DataLabels` the labels sit inside the stacked bars; the share line can run over
  some of them. On dimmed bars a label takes the text colour that reads best on the dimmed fill.
- Some parameters of the bar charts do not apply, such as `-Stacked`, `-Trend` or a second `-Y`
  column; `New-UDEChart` warns when one is given. The help of `-Type` lists them all
  ([Reference](reference.md#new-udechart)).

The line and the reference line take the text and muted colours of the theme, never a series colour.
For every Pareto chart of an app, the `--psu-chart-pareto-*` properties of its stylesheet set them,
the points and the dimming, per light and dark mode ([Themes](themes.md#css-custom-properties)). For
one chart, `-ParetoStyle` takes the same values; its keys are the property names without the prefix,
and it wins over `-Options` and the properties. An unknown key or an invalid value gives a warning:

```powershell
New-UDEChart -Data $tickets -Type pareto -X Cause -Aggregate Count -ParetoStyle @{
    LineColor = '#2e7d32'; ThresholdColor = '#c62828'; ThresholdDash = 'dotted'; DimOpacity = 0.3
}
```

What neither offers goes through `-Options`. The line is the series after the bars, the second one
without `-GroupBy`:

```powershell
New-UDEChart -Data $tickets -Type pareto -X Cause -Aggregate Count -Options @{
    series = @(@{}, @{ symbol = 'diamond'; lineStyle = @{ shadowBlur = 4 } })
}
```
