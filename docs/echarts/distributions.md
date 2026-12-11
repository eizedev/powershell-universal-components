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

Up to 2000 points, the points of a category lie side by side without overlap. Above that, and with
`-Horizontal`, they are spread at random across the category and drawn translucent, so dense spots
look darker; the spread changes when the chart is drawn again. The tooltip shows the point's row.
