---
description: "Shares with New-UDEChart: donut, pie as a rose, funnel, and a treemap or sunburst from paths that zooms in on a click, with labels that contrast with their fill."
---

# Shares

`pie`, `donut` and `funnel` take a name (`-X`) and a value (`-Y`); labels show value and share.
`-Rose` turns a pie into a Nightingale chart. `treemap` and `sunburst` take a hierarchy in `-Path`
(columns from the root, or one column "a/b/c") and zoom in on a click. Labels inside a filled shape are
dark or white, whichever contrasts more with the fill.

## Donut

--8<-- "examples/donut.md"

## Pie as a rose

--8<-- "examples/pie-as-a-rose.md"

## Funnel

--8<-- "examples/funnel.md"

## Treemap from paths

--8<-- "examples/treemap-from-paths.md"

## Sunburst from one path column

--8<-- "examples/sunburst-from-one-path-column.md"

