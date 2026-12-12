---
description: "Operations charts with New-UDEChart: gantt bars for backup windows, maintenance and on-call, events per service over time, and a gauge coloured by -Thresholds."
---

# Operations

`-Type gantt` draws lanes (`-X`) with bars from `-Start` to `-End`, coloured by `-GroupBy`, labelled
with `-Value` in the text colour that contrasts with the bar: backup windows, maintenance, on-call. `-Type events` takes the same rows without
`-End`: one circle per row at its `-Start` time, sized by `-Size`. `-Type gauge` shows the first row's `-Y`:
`-GaugeStyle Progress` (default) as a progress arc, `Ring` as one ring per row, `Grade` as an arc
coloured by `-Thresholds` (upper bounds, ascending) with a needle.

## Backup windows (gantt)

--8<-- "examples/backup-windows-gantt.md"

## Events per service

--8<-- "examples/events-per-service.md"

`-EventStyle Lanes` draws one time line per lane with the circles on it, `Grid` one time axis with the
lanes as rows. `Auto`, the default, takes Lanes while each lane gets about 50 px of the chart's height
(up to 8 lanes at 400 px) and Grid above that, and switches when the chart's height changes. The zoom moves
every lane together; a click gives the event's row as `$EventData`. `-ColorMap` and series `-Options` apply in
both styles; `-Options` for `grid`, `xAxis` and `yAxis` apply to Grid only.

## Gauge with bands

--8<-- "examples/gauge-with-bands.md"

