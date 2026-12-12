# PowerShellUniversal.Component.ECharts.Demo

The showcase app of [PowerShellUniversal.Component.ECharts](https://powershell-universal-components.eize.dev/echarts/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts.Demo   # installs the chart module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.ECharts.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo).
To update, see [Update](https://powershell-universal-components.eize.dev/getting-started/#update).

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
with a fixed seed, with dates counted from today; "Public data" calls public web APIs from the PSU
server. The Live page's sampler, a scheduled endpoint, adds a row every 2 s while the app runs, also
while no Live page is open.

The app has no sign-in, and the Technical page shows the PSU server's processes. Read
[Before you share the app](https://powershell-universal-components.eize.dev/demo/#before-you-share-the-app)
first.

The source of the app is [Apps/Showcase.ps1](Apps/Showcase.ps1); copy parts of it into your own apps.

Documentation: [Demo](https://powershell-universal-components.eize.dev/demo/).
