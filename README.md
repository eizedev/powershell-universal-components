<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="powershell-universal-components" height="90">
  </picture>
</p>

<p align="center">
  Custom components for <a href="https://devolutions.net/powershell-universal/">PowerShell Universal</a> apps,
  each one a PowerShell module you install on its own: interactive <a href="https://echarts.apache.org/">Apache ECharts</a>
  charts, a pivot report builder, a planning calendar, and a <a href="https://perspective-dev.github.io/">Perspective</a> datagrid, pivot and chart,
  fed straight from SQL, REST and PowerShell, forms that hand their answers to your script, carousels, galleries, key figures and videos, and guided tours.
</p>

<p align="center">
  <a href="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml"><img src="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.powershellgallery.com/profiles/Eizedev"><img src="https://img.shields.io/badge/PowerShell%20Gallery-eizedev-0078d4" alt="PowerShell Gallery"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT"></a>
</p>

**[Documentation](https://powershell-universal-components.eize.dev/)** · [Getting started](https://powershell-universal-components.eize.dev/getting-started/) · [Compatibility](https://powershell-universal-components.eize.dev/compatibility/) · [Releases](https://github.com/eizedev/powershell-universal-components/releases)

> [!NOTE]
> The modules are 0.x. A minor release can break things.
> Each break is marked **Breaking** in the module's `CHANGELOG.md`.
> [Upgrading](https://powershell-universal-components.eize.dev/upgrading/) says what to do.
> [Versioning](https://powershell-universal-components.eize.dev/versioning/) lists what the modules treat as public interface.

## Modules

### ECharts

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/echarts-weather-dark.png"><img src="docs/assets/echarts-weather-light.png" alt="ECharts: monthly mean temperature of six cities in 2024 and 2025 as lines, with a zoom slider" width="100%"></picture>

`New-UDEChart` draws 32 [Apache ECharts](https://echarts.apache.org/) chart types, from bars and lines to gantt
charts, network graphs, and KPI matrices. Clicks filter other elements. Readers zoom, export, and go full screen.

- [Try it live](https://powershell-universal-components.eize.dev/try/#echarts) · [Docs](https://powershell-universal-components.eize.dev/echarts/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts)
- Showcase app with 14 pages of examples: [Docs](https://powershell-universal-components.eize.dev/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo)

### Pivot

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/pivot-weather-dark.png"><img src="docs/assets/pivot-weather-light.png" alt="Pivot: mean temperature per month and city of six cities as a colour scale from blue to orange, with the tabs Table, Chart and Both" width="100%"></picture>

`New-UDPivotReport` is a pivot report builder on [pivotkit](https://pivotkit.eize.dev/) ([live demo](https://pivotkit.eize.dev/demo/)). Readers drag
fields into rows, columns, values and filters and get a table or a chart. They save views and export to Excel.

- [Try it live](https://powershell-universal-components.eize.dev/try/#pivot) · [Docs](https://powershell-universal-components.eize.dev/pivot/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot)
- Showcase app with weather data, your own files and a ticket report: [Docs](https://powershell-universal-components.eize.dev/pivot/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot.Demo)

### Event calendar

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/eventcalendar-month-dark.png"><img src="docs/assets/eventcalendar-month-light.png" alt="Event calendar: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel" width="100%"></picture>

`New-UDEventCalendar` is a planning calendar on [EventCalendar](https://github.com/vkurko/calendar): a resource
timeline, week, month, and list. A click opens a detail panel. Readers search, filter types, and export to JSON, CSV, XLSX, and ICS.

- [Try it live](https://powershell-universal-components.eize.dev/try/#event-calendar) · [Docs](https://powershell-universal-components.eize.dev/eventcalendar/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar)
- Showcase app with operations, team and rooms pages: [Docs](https://powershell-universal-components.eize.dev/eventcalendar/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo)

### Perspective

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/perspective-weather-dark.png"><img src="docs/assets/perspective-weather-light.png" alt="Perspective: a bar chart of the mean temperature of six cities, with the toolbar Edit view, Table and Chart" width="100%"></picture>

`New-UDPerspective` is the [Perspective](https://perspective-dev.github.io/) datagrid, pivot table, and WebGL
charts in one. Readers group, split, filter, and sort. A WebAssembly engine handles large row counts.

- [Try it live](https://powershell-universal-components.eize.dev/try/#perspective) · [Docs](https://powershell-universal-components.eize.dev/perspective/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Perspective)

### Survey

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/survey-form-order-dark.png"><img src="docs/assets/survey-form-order-light.png" alt="Survey: an order of two servers, the second one for production with a maintenance window" width="100%"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/survey-form-incident-dark.png"><img src="docs/assets/survey-form-incident-light.png" alt="Survey: the first of three steps of an incident review, with a list, a rating from 1 to 5 and a text field" width="100%"></picture>

`New-UDSurvey` shows forms on the [SurveyJS Form Library](https://github.com/surveyjs/survey-library). One request
can order several servers, lists load from PowerShell to fit the answers, and steps that do not apply stay out.

- [Try it live](https://powershell-universal-components.eize.dev/try/#survey) · [Docs](https://powershell-universal-components.eize.dev/survey/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey)
- Showcase app with a server request, an order of several servers, a form from a table and a form from a file: [Docs](https://powershell-universal-components.eize.dev/survey/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo)

### Media

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-showcase-start-dark.png"><img src="docs/assets/media-showcase-start-light.png" alt="Media: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures" width="100%"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-carousel-dark.png"><img src="docs/assets/media-carousel-light.png" alt="Media: pictures of six sites in a coverflow carousel, the one in the middle in front and its neighbours turned at the sides" width="100%"></picture>

`New-UDCarousel`, `New-UDGallery`, `New-UDImageCompare` and `New-UDVideo` show pictures, PSU components and films.
`New-UDNumber` shows key figures that roll to their value. Each needs no card or style around it.

- [Try it live](https://powershell-universal-components.eize.dev/try/#media) · [Docs](https://powershell-universal-components.eize.dev/media/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media)
- Showcase app with key figures, carousels, galleries, before and after, and a video: [Docs](https://powershell-universal-components.eize.dev/media/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media.Demo)

### Tour

`New-UDTour` shows a new reader around an app, on [driver.js](https://driverjs.com/), and remembers who has seen
it. Highlights, hints and a checklist come with it.

A tour leads through the app, step by step and from page to page:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-steps-dark.png"><img src="docs/assets/tour-showcase-steps-light.png" alt="Tour: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page" width="100%"></picture>

A step can wait until the reader has done it, and PowerShell checks what they entered:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-order-dark.png"><img src="docs/assets/tour-showcase-order-light.png" alt="Tour: the tour points at the field Name of an order form and says that srv-web01 is taken" width="100%"></picture>

A script can light up a single component, and the window takes any PSU component, here a link:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-highlight-dark.png"><img src="docs/assets/tour-showcase-highlight-light.png" alt="Tour: a highlight at the state of a machine says why it needs a restart, with a link to the documentation below the text" width="100%"></picture>

After the tour, hints point at what is new, and a checklist keeps the first steps at hand:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-checklist-dark.png"><img src="docs/assets/tour-showcase-checklist-light.png" alt="Tour: a hint at the button Export says what is new, and the checklist shows the first of three steps as done" width="100%"></picture>

- [Try it live](https://powershell-universal-components.eize.dev/try/#tour) · [Docs](https://powershell-universal-components.eize.dev/tour/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour)
- Showcase app, a machine portal that explains itself: [Docs](https://powershell-universal-components.eize.dev/tour/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo)

## Quick start

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts
```

A first app that runs on any PSU server: the ten verbs with the most PowerShell commands.

```powershell
New-UDApp -Title 'Commands' -Content {
    $rows = Get-Command -CommandType Cmdlet, Function | Where-Object Verb |
        Group-Object Verb | Sort-Object Count -Descending |
        Select-Object -First 10 Name, Count
    New-UDEChart -Data $rows -Type bar -X Name -Y Count
}
```

With your own data it is the same call. From SQL Server, for example:

```powershell
$byTeam = Invoke-Sqlcmd -Query 'SELECT Team, Priority, COUNT(*) AS Tickets FROM Tickets GROUP BY Team, Priority'
New-UDEChart -Data $byTeam -Type bar -X Team -Y Tickets -GroupBy Priority -Stacked
```

[examples/quickstart.ps1](modules/PowerShellUniversal.Component.ECharts/examples/quickstart.ps1) splits the bars
into cmdlets and functions, and a click on a bar shows a toast:

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-quickstart-dark.png"><img src="assets/screenshot-quickstart-light.png" alt="The quick start app: stacked bars of PowerShell commands per verb, cmdlets and functions" width="100%"></picture>

DataTables, `Invoke-RestMethod` results and PowerShell objects go in as they are. Column names match
without regard to case. A column name that matches no column shows the columns the data has.

Your own data from SQL, REST and PowerShell: [Getting started](https://powershell-universal-components.eize.dev/getting-started/).

## Questions and help

- Questions, ideas and what you built: [Discussions](https://github.com/eizedev/powershell-universal-components/discussions).
- Bugs and concrete feature requests: [issues](https://github.com/eizedev/powershell-universal-components/issues).
- Security problems: report them [privately](https://github.com/eizedev/powershell-universal-components/security/advisories/new), see [SECURITY.md](SECURITY.md).

## Development

Build, tests, docs site and releases: [Development](https://powershell-universal-components.eize.dev/development/).
Contributors and coding agents: [PRODUCT.md](PRODUCT.md), [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled libraries keep their own licenses. The build writes their texts into each module's `THIRD-PARTY-NOTICES.txt`.
Icon, header and social preview in `assets/` are generated in [eizedev/brand](https://github.com/eizedev/brand)
and licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The weather in the screenshots: data by
[Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with modified Copernicus Climate Change Service information ([sources](docs/site/data/SOURCES.md)).
