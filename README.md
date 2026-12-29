<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="powershell-universal-components" height="90">
  </picture>
</p>

<p align="center">
  Custom components for <a href="https://devolutions.net/powershell-universal/">PowerShell Universal</a> apps,
  each one a PowerShell module you install on its own: interactive <a href="https://echarts.apache.org/">Apache ECharts</a>
  charts, a pivot report builder, a planning calendar, a Gantt chart and roadmap, and a <a href="https://perspective-dev.github.io/">Perspective</a> datagrid, pivot and chart,
  fed straight from SQL, REST and PowerShell, forms that hand their answers to your script, carousels, galleries, key figures and videos, guided tours, and QR codes and barcodes.
</p>

<p align="center">
  <a href="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml"><img src="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.powershellgallery.com/profiles/Eizedev"><img src="https://img.shields.io/badge/PowerShell%20Gallery-eizedev-0078d4" alt="PowerShell Gallery"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT"></a>
</p>

**[Documentation](https://powershell-universal-components.eize.dev/)** · [Quick start](#quick-start) · [Getting started](https://powershell-universal-components.eize.dev/getting-started/) · [Compatibility](https://powershell-universal-components.eize.dev/compatibility/) · [Releases](https://github.com/eizedev/powershell-universal-components/releases)

> [!NOTE]
> The modules are 0.x. A minor release can break things.
> Each break is marked **Breaking** in the module's `CHANGELOG.md`.
> [Upgrading](https://powershell-universal-components.eize.dev/upgrading/) says what to do.
> [Versioning](https://powershell-universal-components.eize.dev/versioning/) lists what the modules treat as public interface.

## Modules

### ECharts

<a href="https://powershell-universal-components.eize.dev/assets/images/screenshot-highlights-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-highlights-dark.png"><img src="assets/screenshot-highlights-light.png" alt="ECharts: backup jobs of a night as a gantt chart with one failed job, bars with a dashed average, a trend and pins on the highest and lowest month, and a labelled donut" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/images/screenshot-job-details-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-job-details-dark.png"><img src="assets/screenshot-job-details-light.png" alt="ECharts: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend" width="100%"></picture></a>

`New-UDEChart` draws 32 [Apache ECharts](https://echarts.apache.org/) chart types, from bars and lines to gantt
charts, network graphs, and KPI matrices. A click runs your PowerShell, such as a window with
details or a filter for the page. Averages, trends, limits, and pins on the highest and lowest value take one parameter each.

- [Try it live](https://powershell-universal-components.eize.dev/try/#echarts) · [Docs](https://powershell-universal-components.eize.dev/echarts/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts)
- Showcase app with 14 pages of examples: [Docs](https://powershell-universal-components.eize.dev/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo)

### Pivot

<a href="https://powershell-universal-components.eize.dev/assets/pivot-weather-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/pivot-weather-dark.png"><img src="docs/assets/pivot-weather-light.png" alt="Pivot: mean temperature per month and city, with the fields of the report on top, the table as a colour scale and the chart beside it" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/pivot-rows-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/pivot-rows-dark.png"><img src="docs/assets/pivot-rows-light.png" alt="Pivot: a click on the value of London in February has opened a panel with the 57 days behind it" width="100%"></picture></a>

`New-UDPivotReport` is a pivot report builder on [pivotkit](https://pivotkit.eize.dev/) ([live demo](https://pivotkit.eize.dev/demo/)). Readers drag
fields into rows, columns, values and filters and get a table or a chart. They save views and export to Excel.

- [Try it live](https://powershell-universal-components.eize.dev/try/#pivot) · [Docs](https://powershell-universal-components.eize.dev/pivot/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot)
- Showcase app with weather data, your own files and a ticket report: [Docs](https://powershell-universal-components.eize.dev/pivot/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot.Demo)

### Event calendar

<a href="https://powershell-universal-components.eize.dev/assets/eventcalendar-month-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/eventcalendar-month-dark.png"><img src="docs/assets/eventcalendar-month-light.png" alt="Event calendar: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel" width="100%"></picture></a>

`New-UDEventCalendar` is a planning calendar on [EventCalendar](https://github.com/vkurko/calendar): a resource
timeline, week, month, and list. A click opens a detail panel. Readers search, filter types, and export to JSON, CSV, XLSX, and ICS.

- [Try it live](https://powershell-universal-components.eize.dev/try/#event-calendar) · [Docs](https://powershell-universal-components.eize.dev/eventcalendar/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar)
- Showcase app with operations, team and rooms pages: [Docs](https://powershell-universal-components.eize.dev/eventcalendar/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo)

### Perspective

<a href="https://powershell-universal-components.eize.dev/assets/perspective-weather-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/perspective-weather-dark.png"><img src="docs/assets/perspective-weather-light.png" alt="Perspective: 4,386 days as points, hours of sunshine against temperature, one chart per city" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/perspective-editor-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/perspective-editor-dark.png"><img src="docs/assets/perspective-editor-light.png" alt="Perspective: the hours of sunshine per month and city as a heatmap, with the editor open in which readers rearrange it" width="100%"></picture></a>

`New-UDPerspective` is the [Perspective](https://perspective-dev.github.io/) datagrid, pivot table, and WebGL
charts in one. Readers group, split, filter, and sort. A WebAssembly engine handles large row counts.

- [Try it live](https://powershell-universal-components.eize.dev/try/#perspective) · [Docs](https://powershell-universal-components.eize.dev/perspective/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Perspective)

### Survey

<a href="https://powershell-universal-components.eize.dev/assets/survey-form-order-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/survey-form-order-dark.png"><img src="docs/assets/survey-form-order-light.png" alt="Survey: an order of two servers, the second one for production with a maintenance window" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/survey-form-review-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/survey-form-review-dark.png"><img src="docs/assets/survey-form-review-light.png" alt="Survey: the review before the order is sent, with all answers for both servers" width="100%"></picture></a>

`New-UDSurvey` shows forms on the [SurveyJS Form Library](https://github.com/surveyjs/survey-library). One request
can order several servers, lists load from PowerShell to fit the answers, and steps that do not apply stay out.

- [Try it live](https://powershell-universal-components.eize.dev/try/#survey) · [Docs](https://powershell-universal-components.eize.dev/survey/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey)
- Showcase app with a server request, an order of several servers, a form from a table and a form from a file: [Docs](https://powershell-universal-components.eize.dev/survey/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo)

### Media

<a href="https://powershell-universal-components.eize.dev/assets/media-showcase-start-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-showcase-start-dark.png"><img src="docs/assets/media-showcase-start-light.png" alt="Media: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/media-carousel-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-carousel-dark.png"><img src="docs/assets/media-carousel-light.png" alt="Media: pictures of six sites in a coverflow carousel, the one in the middle in front and its neighbours turned at the sides" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/media-video-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-video-dark.png"><img src="docs/assets/media-video-light.png" alt="Media: the video player with subtitles, settings, picture in picture and full screen" width="100%"></picture></a>

`New-UDCarousel`, `New-UDGallery`, `New-UDImageCompare` and `New-UDVideo` show pictures, PSU components and films.
`New-UDNumber` shows key figures that roll to their value. Each needs no card or style around it.

- [Try it live](https://powershell-universal-components.eize.dev/try/#media) · [Docs](https://powershell-universal-components.eize.dev/media/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media)
- Showcase app with key figures, carousels, galleries, before and after, and a video: [Docs](https://powershell-universal-components.eize.dev/media/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media.Demo)

### Gantt

<a href="https://powershell-universal-components.eize.dev/assets/gantt-days-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-days-dark.png"><img src="docs/assets/gantt-days-light.png" alt="Gantt: a change as a short plan in days, with what comes before and after it" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/gantt-plan-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-plan-dark.png"><img src="docs/assets/gantt-plan-light.png" alt="Gantt: a server migration over four months, with phases, dependencies, owners and progress" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/gantt-roadmap-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-roadmap-dark.png"><img src="docs/assets/gantt-roadmap-light.png" alt="Gantt: the initiatives of a year as a roadmap over the quarters, with goal, budget and steps of the selected one in the panel" width="100%"></picture></a>

`New-UDGantt` is a Gantt chart and roadmap on [SVAR React Gantt](https://github.com/svar-widgets/react-gantt). Readers
drag bars, draw dependencies and fill in a form, and your script saves each change. Export to XLSX, CSV, and JSON.

- [Try it live](https://powershell-universal-components.eize.dev/try/#gantt) · [Docs](https://powershell-universal-components.eize.dev/gantt/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt)
- Showcase app with a change in days, a migration to edit, a rollout in rings and a roadmap: [Docs](https://powershell-universal-components.eize.dev/gantt/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt.Demo)

### Tour

`New-UDTour` shows a new reader around an app, on [driver.js](https://driverjs.com/), and remembers who has seen
it. Highlights, hints and a checklist come with it.

A tour leads through the app, step by step and from page to page:

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-steps-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-steps-dark.png"><img src="docs/assets/tour-showcase-steps-light.png" alt="Tour: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page" width="100%"></picture></a>

A step can wait until the reader has done it, and PowerShell checks what they entered:

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-order-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-order-dark.png"><img src="docs/assets/tour-showcase-order-light.png" alt="Tour: the tour points at the field Name of an order form and says that srv-web01 is taken" width="100%"></picture></a>

A script can light up a single component, and the window takes any PSU component, here a link:

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-attention-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-attention-dark.png"><img src="docs/assets/tour-showcase-attention-light.png" alt="Tour: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text" width="100%"></picture></a>

After the tour, hints point at what is new, and a checklist keeps the first steps at hand:

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-checklist-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-checklist-dark.png"><img src="docs/assets/tour-showcase-checklist-light.png" alt="Tour: a hint at the button Export says what is new, and the checklist shows the first of three steps as done" width="100%"></picture></a>

- [Try it live](https://powershell-universal-components.eize.dev/try/#tour) · [Docs](https://powershell-universal-components.eize.dev/tour/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour)
- Showcase app, a machine portal that explains itself: [Docs](https://powershell-universal-components.eize.dev/tour/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo)

### Barcode

`New-UDBarcode` shows QR codes and barcodes, on [bwip-js](https://github.com/metafloor/bwip-js): a link a phone opens,
a serial number for a hand scanner, a label for a parcel. With your logo and colours, to save as PNG or SVG.

<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-assets-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-assets-dark.png"><img src="docs/assets/barcode-showcase-assets-light.png" alt="Barcode: a list of devices, and beside it the label of the chosen one with a QR code, a logo and a barcode" width="100%"></picture></a>

From a tiny DataMatrix to a GS1 code for trade, there are 16 types:

<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-types-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-types-dark.png"><img src="docs/assets/barcode-showcase-types-light.png" alt="Barcode: all 16 types of codes, each with a sentence on what it is for" width="100%"></picture></a>

A content the type cannot hold, such as an umlaut in Code 128, is refused before a wrong label is printed:

<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-refused-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-refused-dark.png"><img src="docs/assets/barcode-showcase-refused-light.png" alt="Barcode: Code 128 refuses a text with an umlaut, and the message says which types take it" width="100%"></picture></a>

- [Try it live](https://powershell-universal-components.eize.dev/try/#barcode) · [Docs](https://powershell-universal-components.eize.dev/barcode/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode)
- Showcase app with device labels, a delivery, all types and a page for your own content: [Docs](https://powershell-universal-components.eize.dev/barcode/demo/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode.Demo)

## Quick start

Each module installs on its own. For the app below:

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts, PowerShellUniversal.Component.Pivot, PowerShellUniversal.Component.Media
```

It needs [a version of PSU that these modules support](https://powershell-universal-components.eize.dev/compatibility/#psu) with PowerShell 7.6 or later and no data of your own: a number that rolls, a chart that answers
a click, and a report your readers rearrange.

```powershell
New-UDApp -Title 'Commands' -Content {
    $commands = Get-Command -CommandType Cmdlet, Function | Where-Object Verb | Select-Object Name, Verb, Source
    New-UDNumber -Value $commands.Count -Label 'PowerShell commands on this server'
    New-UDEChart -Data $commands -Type pareto -X Verb -Aggregate Count -OnClick {
        if ($EventData.row) { Show-UDToast "$($EventData.name): $($EventData.value) commands" }
    }
    New-UDPivotReport -Id 'commands' -Data $commands -View @{ rows = @('Source'); values = @(@{ field = 'Name'; agg = 'count' }) }
}
```

With your own data, each module is one call. The other modules install the same way, as
`PowerShellUniversal.Component.<Name>`:

```powershell
$tickets = Invoke-Sqlcmd -Query 'SELECT Id, Team, Priority, Title, Opened, Due FROM Tickets'

New-UDEChart -Data $tickets -Type bar -X Team -GroupBy Priority -Aggregate Count -Stacked
New-UDPivotReport -Id 'tickets' -Data $tickets
New-UDPerspective -Data $tickets -GroupBy Team -SplitBy Priority -Columns Id -Aggregates @{ Id = 'count' }
New-UDEventCalendar -Events ($tickets | ConvertTo-UDEventCalendarData -Start Opened -End Due) -View DayGridMonth
New-UDGantt -Tasks ($tickets | ConvertTo-UDGanttData -Start Opened -End Due -Type Priority)
New-UDNumber -Value $tickets.Count -Label 'Tickets'

# a form works the other way: your script gets the answers
New-UDSurvey -Content {
    New-UDSurveyField -Name title -Label 'What is broken?' -Required
} -OnFinish { Show-UDToast "Thank you: $($EventData.Context.title)" }
```

DataTables, `Invoke-RestMethod` results and PowerShell objects go in as they are. Column names match
without regard to case. Tour installs the same way and needs no data.

[Getting started](https://powershell-universal-components.eize.dev/getting-started/) goes on from here: data from SQL, REST and PowerShell for each module, and the showcase apps.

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
