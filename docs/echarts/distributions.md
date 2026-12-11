---
description: "Distributions with New-UDEChart: a histogram of -Y with -Bins and the median, a boxplot with quartiles, whiskers and outliers per group, and a strip plot with every value as a point."
---

# Distributions

`-Type histogram` bins the values of `-Y` (`-Bins` sets the number) and draws the median unless
`-MarkLine` says otherwise; `-Type boxplot` computes quartiles, whiskers and outliers per `-X` group.
`-Type strip` draws every value as a point in its `-X` category, `-GroupBy` colours them.

## Lead time histogram with SLA

--8<-- "examples/lead-time-histogram-with-sla.md"

## Boxplot per team

--8<-- "examples/boxplot-per-team.md"

## Every ticket per team

--8<-- "examples/every-ticket-per-team.md"

Up to 2000 points, ECharts places the points of a category side by side. Where a category's band is
full, and between the colours of `-GroupBy`, they still overlap. A band is narrow with many
categories, and with `-Horizontal` in a low chart: give such a chart more `-Height`. Above 2000
points, they are spread at random across the category; the spread changes when the chart is drawn
again. The points are translucent, so dense spots look darker. The tooltip shows the point's
row.
