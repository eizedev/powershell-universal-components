---
title: ECharts showcase app
description: "PowerShellUniversal.Component.ECharts.Demo - the showcase app of the ECharts module as a module: 14 pages of New-UDEChart examples with generated and public data."
---

# ECharts showcase app

`PowerShellUniversal.Component.ECharts.Demo` is the showcase app of the [ECharts module](echarts/index.md)
as a module: install it and an app needs one line. There is also a [pivot](pivot/demo.md), an
[event calendar](eventcalendar/demo.md), a [survey](survey/demo.md), a [media](media/demo.md), a
[Gantt](gantt/demo.md), a [tour](tour/demo.md), a [barcode](barcode/demo.md) and a
[command palette](commandpalette/demo.md) showcase app;
the Perspective module has example apps in its
[folder](https://github.com/eizedev/powershell-universal-components/tree/HEAD/modules/PowerShellUniversal.Component.Perspective/examples).

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts.Demo   # installs the chart module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.ECharts.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo). PSU does not find the module? [Install it for all users](getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDEChartShowcase
```

Fourteen pages: basics, every bar variant, a ticket report (lead time with SLA, boxplot and every
ticket as a point, previous period, filters on a table), finance (waterfall, plan versus actual,
candlestick), managed services (KPI matrix, VMware, storage, backup, customer ranking), operations
(backup gantt, changes and alerts over time, forecasts, dependencies), a data platform that combines
many source systems (coverage, gaps, network path, asset 360), calendars, intraday charts with axis
breaks, public data, layouts, technical examples, live data and a benchmark. All data is generated
with a fixed seed; "Public data" calls public web APIs from the PSU server.

![Operations page in the light theme: backup jobs per server as a gantt chart, maintenance windows, availability rings, an SLA gauge, and customers as bubbles](assets/images/screenshot-operations-light.png#only-light)
![Operations page in the dark theme: backup jobs per server as a gantt chart, maintenance windows, availability rings, an SLA gauge, and customers as bubbles](assets/images/screenshot-operations-dark.png#only-dark)

![Finance page in the light theme: a waterfall, plan against actual, the variance in red and blue, the year to date, and costs as a treemap and a sunburst](assets/images/screenshot-finance-light.png#only-light)
![Finance page in the dark theme: a waterfall, plan against actual, the variance in red and blue, the year to date, and costs as a treemap and a sunburst](assets/images/screenshot-finance-dark.png#only-dark)

![Data platform page of the showcase app in the light theme: coverage heatmap of source systems per asset class, and assets per number of sources](assets/images/screenshot-data-platform-light.png#only-light)
![Data platform page of the showcase app in the dark theme: coverage heatmap of source systems per asset class, and assets per number of sources](assets/images/screenshot-data-platform-dark.png#only-dark)

![Ticket report page in the light theme: SLA gauge, opened per day against the previous period, lead time histogram, boxplot per team](assets/images/screenshot-ticket-report-light.png#only-light)
![Ticket report page in the dark theme: SLA gauge, opened per day against the previous period, lead time histogram, boxplot per team](assets/images/screenshot-ticket-report-dark.png#only-dark)

![Managed services page in the light theme: service review, a KPI matrix of sparklines per customer](assets/images/screenshot-service-review-light.png#only-light)
![Managed services page in the dark theme: service review, a KPI matrix of sparklines per customer](assets/images/screenshot-service-review-dark.png#only-dark)

## Before you share the app

The app has no sign-in, and two pages read the PSU server:

- **Technical** shows the server's twelve largest processes with their names and process ids, and
  the size of each folder of the PSU program folder. It reads both on every page view.
- **Public data** calls five public web services from the server. The app keeps each answer for an hour. It
  tries a failed call again on the next view, and each try can take up to 45 seconds.

The Live page's sampler, a scheduled endpoint, adds a row every 2 s from the start of the app, also
while no Live page is open.

Protect the app before people outside your network can reach it, for example with a role in PSU.

The source of the app is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/Apps/Showcase.ps1);
copy parts of it into your own apps.

## Reference

--8<-- "reference/New-UDEChartShowcase.md"
