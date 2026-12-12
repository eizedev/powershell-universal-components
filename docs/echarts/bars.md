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
cumulative share reaches the threshold keep their colour at reduced opacity.

--8<-- "examples/the-few-causes-behind-most-tickets.md"

- `-Y` is the value of each row; rows with the same category combine with `-Aggregate` (`Count`
  counts rows, without it the last row wins). `-Format` applies to the values in axis and tooltip.
- `-GroupBy` stacks the bars per group. Categories are ranked by their total; the line runs on the
  totals.
- `-Horizontal` puts the largest category on top and the cumulative share on an axis above the bars.
- A category with a negative value is left out, and a note below the plot says how many. When all
  values are 0, the bars stand without line and dimming.
- The tooltip shows the category, its value (each group's with `-GroupBy`, and the total), its share
  and its cumulative share.
- `-MarkLine` statistics belong to the bars, not to the line. The toolbox has no line, bar or stack
  switch for this type.
- A click on a bar sends the category's first row as `$EventData.row` (with `-GroupBy`: of the
  category and group). `$EventData.dataIndex` is the rank, 0 for the largest bar.
- CSV and Excel export the rows of `-Data` as given, not the ranked categories.
- `-SecondaryY`, `-Stacked`, `-Normalize`, `-Facet`, `-Sparkline`, `-Trend` and `-Band` do not apply.
- The line, the reference line and the dimming follow the `--psu-chart-pareto-*` properties of the
  app's stylesheet, per light and dark mode: [Themes](themes.md#css-custom-properties).

