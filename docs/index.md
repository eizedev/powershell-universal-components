---
title: Overview
description: "Custom components for PowerShell Universal apps: charts, pivot reports, calendars, Gantt charts, datagrids, forms, media, guided tours, QR codes, barcodes and a command palette."
---

# Components for PowerShell Universal apps

Charts, reports, plans, forms and more for your [PowerShell Universal](https://devolutions.net/powershell-universal/)
(PSU) apps, built, filled and controlled from PowerShell. PSU brings buttons, tables, forms and simple charts. The
modules here go further: each one adds something PSU cannot do yet, or takes something it has a good step further.
They build on well-known open-source libraries, install one by one and are free (MIT).

[Getting started](getting-started.md){ .md-button .md-button--primary }
[Try it live](try.md){ .md-button }

**One backup failed last night, and one number turned red. What was the cause? Four clicks later, you know.**

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="assets/films/operations-light.webp" aria-label="Film: why did a backup fail last night?" aria-describedby="film-operations">
<source src="assets/films/operations-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="assets/films/operations-dark.webp" aria-label="Film: why did a backup fail last night?" aria-describedby="film-operations">
<source src="assets/films/operations-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-operations">Film without sound: a click on the key figure of the failed backup starts a tour to the red bar in the chart. The bar opens the job's last runs and its VMs with their errors. The calendar shows a patch window on the same VM at the same time. The pivot report shows that 42 % of the backups during maintenance fail, against 1 % otherwise. A click on that number opens the rows behind it, and the report is exported to Excel. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/backup-operations.ps1">backup-operations.ps1</a>.</figcaption>
</figure>

[Key figures](media/index.md), a [tour](tour/index.md), a [chart](echarts/index.md), a [calendar](eventcalendar/index.md)
and a [pivot report](pivot/index.md) work together here with PSU's own table and modal. All of it is one app, written in
PowerShell.

<div class="cards" markdown>

- [**ECharts**](echarts/index.md)<br>`New-UDEChart`: interactive charts, from bars and lines to gantt and network graphs.
- [**Pivot**](pivot/index.md)<br>`New-UDPivotReport`: a pivot report builder with table, chart, views and Excel export.
- [**Event calendar**](eventcalendar/index.md)<br>`New-UDEventCalendar`: a planning calendar with a resource timeline and a detail panel per event.
- [**Perspective**](perspective/index.md)<br>`New-UDPerspective`: a datagrid, pivot table and WebGL charts that readers rearrange.
- [**Survey**](survey/index.md)<br>`New-UDSurvey`: forms whose fields, lists and steps depend on each other.
- [**Media**](media/index.md)<br>`New-UDCarousel`, `New-UDNumber` and more: carousels, key figures, galleries and videos.
- [**Gantt**](gantt/index.md)<br>`New-UDGantt`: a plan with dependencies and a roadmap that readers can edit.
- [**Tour**](tour/index.md)<br>`New-UDTour`: guided tours, highlights, hints and a checklist that explain an app to its readers.
- [**Barcode**](barcode/index.md)<br>`New-UDBarcode`: QR codes and barcodes for links, labels and parcels, with your logo.
- [**Command palette**](commandpalette/index.md)<br>`New-UDCommandPalette`: one search with Ctrl+K for pages, actions and your own systems.

</div>

The examples on this site run live in your browser, without a PowerShell Universal server. A script block meant for
the server shows its `$EventData` instead of running.

## Why these modules

- **Your data as it comes.** SQL results, REST answers, CSV files, hashtables, the output of any PowerShell command: pass it in and name the
  columns. Dates, time spans and empty database fields are taken care of.
- **At home in PSU.** They are PSU components like any other. Put them into cards, pages and modals, run PowerShell on a click. Their
  parameters are named like those of PSU's own commands.
- **Made to work together.** A click in a chart can filter a plan, and an order in the plan can open its label, all in one short script.
- **The library, not a small part of it.** Each command brings as much of its library to PowerShell as it can, so that your idea is
  a parameter and not a feature request.
- **One look.** Light and dark theme follow the app. Set your colours and text size [once for all of them](echarts/themes.md) with
  design tokens (Perspective keeps its own look).
- **Held to one standard.** [The module standard](development/module-standard.md) says what every module has to offer, from export to
  keyboard use. New modules meet it from the start, the older ones are catching up. Tests run on every change, and changelogs name every breaking change.

## ECharts

**Charts that answer.**
`New-UDEChart` draws 32 chart types on [Apache ECharts](https://echarts.apache.org/), from bars and
lines to gantt, rankings, radial bars, network graphs, trees and KPI matrices; zoom, range selection,
click events that filter other elements, linked charts, trends with forecast, CSV/Excel/PNG export,
full screen, light and dark theme, corporate themes.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts
```

In the PowerShell Gallery: [PowerShellUniversal.Component.ECharts](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts). PSU does not find the module? [Install it for all users](getting-started.md#install).

![ECharts in the light theme: backup jobs of a night as a gantt chart with one failed job, bars with a dashed average, a trend and pins on the highest and lowest month, and a labelled donut](assets/images/screenshot-highlights-light.png#only-light)
![ECharts in the dark theme: backup jobs of a night as a gantt chart with one failed job, bars with a dashed average, a trend and pins on the highest and lowest month, and a labelled donut](assets/images/screenshot-highlights-dark.png#only-dark)

A click runs your PowerShell. Here it opens a window with the job's last runs. The code of both pictures:
[examples/highlights.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/examples/highlights.ps1).

![ECharts in the light theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](assets/images/screenshot-job-details-light.png#only-light)
![ECharts in the dark theme: after a click on the failed job, a window with its result and its last 15 runs as bars with average and trend](assets/images/screenshot-job-details-dark.png#only-dark)

[ECharts overview](echarts/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](demo.md){ .md-button title="PowerShellUniversal.Component.ECharts.Demo: 14 pages of New-UDEChart examples" }

## Pivot

**A report builder like Excel's PivotTable, inside your app.**
`New-UDPivotReport` puts a pivot report on a page: readers drag fields into rows, columns, values and
filters and get a table or a chart.

![The pivot report in the light theme: mean temperature per month and city, with the fields of the report on top, the table as a colour scale and the chart beside it](assets/pivot-weather-light.png#only-light)
![The pivot report in the dark theme: mean temperature per month and city, with the fields of the report on top, the table as a colour scale and the chart beside it](assets/pivot-weather-dark.png#only-dark)

A click on a value shows the rows behind it:

![The pivot report in the light theme: a click on the value of London in February has opened a panel with the 57 days behind it](assets/pivot-rows-light.png#only-light)
![The pivot report in the dark theme: a click on the value of London in February has opened a panel with the 57 days behind it](assets/pivot-rows-dark.png#only-dark)

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Pivot

# $days: one row per city and day with City, Date and Temperature
New-UDPivotReport -Id 'weather' -Data $days -View @{
    derived = @(@{ name = 'Month'; field = 'Date'; by = 'month' })
    rows = @('Month'); cols = @('City')
    values = @(@{
        field = 'Temperature'; agg = 'average'; format = 'number:1'
        conditional = @{ type = 'colorScale'; colors = @('#1771be', '#e4e6e9', '#d97d00') }
    })
}
```

The first picture shows this report with **Fields in the report** unfolded and the tab **Both**. The full example, with the call
that loads the weather data:
[Weather of six cities](pivot/index.md#weather-of-six-cities).

[PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot) ·
[pivotkit docs](https://pivotkit.eize.dev/) · [Live demo](https://pivotkit.eize.dev/demo/) ·
[How readers use the report](https://pivotkit.eize.dev/use/) · [Module versioning](versioning.md)

[Pivot overview](pivot/index.md){ .md-button .md-button--primary }
[Templates, view files and roles](pivot/templates.md){ .md-button }
[Showcase app (demo)](pivot/demo.md){ .md-button title="PowerShellUniversal.Component.Pivot.Demo: weather, the examples, your own files, reports as files, rows from a server and a ticket report" }

## Event calendar

**What happens when, and what is behind it.**
`New-UDEventCalendar` puts [EventCalendar](https://github.com/vkurko/calendar) into an app: maintenance
windows, on-call duty or room bookings on a resource timeline, a week, a month or a list, with a detail
panel per event, search, a type filter and export to JSON, CSV, XLSX and ICS.

![The event calendar in the light theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](assets/eventcalendar-operations-light.png#only-light)
![The event calendar in the dark theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](assets/eventcalendar-operations-dark.png#only-dark)

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar

# $windows: one row per maintenance window with WindowId, Name, Begins, Ends, Ring and Kind
$events = $windows | ConvertTo-UDEventCalendarData -Id WindowId -Title Name -Start Begins -End Ends -Resource Ring -Type Kind
New-UDEventCalendar -Events $events -Resources 'Ring 0', 'Ring 1', 'Backup' -View ResourceTimelineWeek
```

The month view of the same calendar, with a backup job selected:

![The event calendar in the light theme: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel](assets/eventcalendar-month-light.png#only-light)
![The event calendar in the dark theme: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel](assets/eventcalendar-month-dark.png#only-dark)

[PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar) ·
[The full example](eventcalendar/index.md#which-maintenance-windows-overlap-this-week) · [Try it live](try.md#event-calendar) · [EventCalendar docs](https://github.com/vkurko/calendar#readme)

[Event calendar overview](eventcalendar/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](eventcalendar/demo.md){ .md-button }

## Perspective

**A data table for many rows.**
`New-UDPerspective` puts the [Perspective](https://perspective-dev.github.io/) datagrid, pivot table
and WebGL charts in one into an app; readers group, split, filter and sort themselves, and a
WebAssembly engine keeps large row counts fast.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Perspective
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Perspective](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Perspective). PSU does not find the module? [Install it for all users](getting-started.md#install).

![Perspective in the light theme: 4,386 days as points, hours of sunshine against temperature, one chart per city](assets/perspective-weather-light.png#only-light)
![Perspective in the dark theme: 4,386 days as points, hours of sunshine against temperature, one chart per city](assets/perspective-weather-dark.png#only-dark)

![Perspective in the light theme: the hours of sunshine per month and city as a heatmap, with the editor open in which readers rearrange it](assets/perspective-editor-light.png#only-light)
![Perspective in the dark theme: the hours of sunshine per month and city as a heatmap, with the editor open in which readers rearrange it](assets/perspective-editor-dark.png#only-dark)

[Perspective overview](perspective/index.md){ .md-button .md-button--primary }
[Using the viewer](perspective/using.md){ .md-button }

## Survey

**Forms that think along.**
`New-UDSurvey` shows forms built with the [SurveyJS Form Library](https://github.com/surveyjs/survey-library). One
request can order several servers, lists load from PowerShell to fit the answers, and steps that do not apply stay out.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey). PSU does not find the module? [Install it for all users](getting-started.md#install).

![A survey form in the light theme: an order of two servers, the second one for production with a maintenance window](assets/survey-form-order-light.png#only-light)
![A survey form in the dark theme: an order of two servers, the second one for production with a maintenance window](assets/survey-form-order-dark.png#only-dark)

![A survey form in the light theme: the review before the order is sent, with all answers for both servers](assets/survey-form-review-light.png#only-light)
![A survey form in the dark theme: the review before the order is sent, with all answers for both servers](assets/survey-form-review-dark.png#only-dark)

[Survey overview](survey/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](survey/demo.md){ .md-button }

## Media

**A start page people like to open.**
The media module shows pictures, films and key figures: a carousel, a gallery, before and after, a video player, and
numbers that roll to their value. Each is one command and needs no card or style around it.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Media
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Media](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media). PSU does not find the module? [Install it for all users](getting-started.md#install).

![Media in the light theme: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures](assets/media-showcase-start-light.png#only-light)
![Media in the dark theme: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures](assets/media-showcase-start-dark.png#only-dark)

![Media in the light theme: pictures of six sites in a coverflow carousel, the one in the middle in front and its neighbours turned at the sides](assets/media-carousel-light.png#only-light)
![Media in the dark theme: pictures of six sites in a coverflow carousel, the one in the middle in front and its neighbours turned at the sides](assets/media-carousel-dark.png#only-dark)

![The video player in the light theme: a film of a server room with a subtitle, and the controls for subtitles, settings, picture in picture and full screen](assets/media-video-light.png#only-light)
![The video player in the dark theme: a film of a server room with a subtitle, and the controls for subtitles, settings, picture in picture and full screen](assets/media-video-dark.png#only-dark)

[Media overview](media/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](media/demo.md){ .md-button }

## Gantt

**Project plans and roadmaps in the browser.**
`New-UDGantt` puts [SVAR React Gantt](https://github.com/svar-widgets/react-gantt) into an app: a plan with phases,
dependencies and milestones beside its table, and the same tasks as a roadmap. Readers can edit it, and your
script saves each change.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Gantt
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Gantt](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt). PSU does not find the module? [Install it for all users](getting-started.md#install).

A short plan in days, one over months, and a roadmap over the quarters:

![The Gantt chart in the light theme: a change as a short plan in days, with what comes before and after it](assets/gantt-days-light.png#only-light)
![The Gantt chart in the dark theme: a change as a short plan in days, with what comes before and after it](assets/gantt-days-dark.png#only-dark)

![The Gantt chart in the light theme: a server migration over four months, with phases, dependencies, owners and progress](assets/gantt-plan-light.png#only-light)
![The Gantt chart in the dark theme: a server migration over four months, with phases, dependencies, owners and progress](assets/gantt-plan-dark.png#only-dark)

![The Gantt chart in the light theme: the initiatives of a year as a roadmap over the quarters, with goal, budget and steps of the selected one in the panel](assets/gantt-roadmap-light.png#only-light)
![The Gantt chart in the dark theme: the initiatives of a year as a roadmap over the quarters, with goal, budget and steps of the selected one in the panel](assets/gantt-roadmap-dark.png#only-dark)

[Gantt overview](gantt/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](gantt/demo.md){ .md-button }

## Tour

**An app that explains itself.**
`New-UDTour` shows a new reader around an app, on [driver.js](https://driverjs.com/), and remembers who has seen
it. Highlights, hints and a checklist come with it.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Tour
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Tour](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour). PSU does not find the module? [Install it for all users](getting-started.md#install).

A tour leads through the app, step by step and from page to page:

![A tour in the light theme: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page](assets/tour-showcase-steps-light.png#only-light)
![A tour in the dark theme: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page](assets/tour-showcase-steps-dark.png#only-dark)

A step can wait until the reader has done it, and PowerShell checks what they entered:

![A tour in the light theme: the tour points at the field Name of an order form and says that srv-web01 is taken](assets/tour-showcase-order-light.png#only-light)
![A tour in the dark theme: the tour points at the field Name of an order form and says that srv-web01 is taken](assets/tour-showcase-order-dark.png#only-dark)

A script can light up a single component, and the window takes any PSU component, here a link:

![The app in the light theme: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text](assets/tour-showcase-attention-light.png#only-light)
![The app in the dark theme: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text](assets/tour-showcase-attention-dark.png#only-dark)

After the tour, hints point at what is new, and a checklist keeps the first steps at hand:

![The app in the light theme: a hint at the button Export says what is new, and the checklist shows the first of three steps as done](assets/tour-showcase-checklist-light.png#only-light)
![The app in the dark theme: a hint at the button Export says what is new, and the checklist shows the first of three steps as done](assets/tour-showcase-checklist-dark.png#only-dark)

[Tour overview](tour/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](tour/demo.md){ .md-button }

## Barcode

`New-UDBarcode` shows QR codes and barcodes, on [bwip-js](https://github.com/metafloor/bwip-js): a link a phone opens,
a serial number for a hand scanner, a label for a parcel. With your logo and colours, to save as PNG or SVG.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Barcode
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Barcode](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode). PSU does not find the module? [Install it for all users](getting-started.md#install).

![The app in the light theme: a list of devices, and beside it the label of the chosen one with a QR code, a logo and a barcode](assets/barcode-showcase-assets-light.png#only-light)
![The app in the dark theme: a list of devices, and beside it the label of the chosen one with a QR code, a logo and a barcode](assets/barcode-showcase-assets-dark.png#only-dark)

From a tiny DataMatrix to a GS1 code for trade, there are 16 types:

![The app in the light theme: all 16 types of codes, each with a sentence on what it is for](assets/barcode-showcase-types-light.png#only-light)
![The app in the dark theme: all 16 types of codes, each with a sentence on what it is for](assets/barcode-showcase-types-dark.png#only-dark)

A content the type cannot hold, such as an umlaut in Code 128, is refused before a wrong label is printed:

![The app in the light theme: Code 128 refuses a text with an umlaut, and the message says which types take it](assets/barcode-showcase-refused-light.png#only-light)
![The app in the dark theme: Code 128 refuses a text with an umlaut, and the message says which types take it](assets/barcode-showcase-refused-dark.png#only-dark)

[Barcode overview](barcode/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](barcode/demo.md){ .md-button }

## Command palette

**One search for the whole app.**
`New-UDCommandPalette` opens with Ctrl+K, on [kbar](https://github.com/timc1/kbar). It finds the app's pages, runs
actions, and searches your servers, people or tickets on the server.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette
```

In the PowerShell Gallery: [PowerShellUniversal.Component.CommandPalette](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette). PSU does not find the module? [Install it for all users](getting-started.md#install).

Several systems are searched at once, and a slow one does not hold up the others:

![The app in the light theme: the search for web found servers, a customer and tickets at once, and the details of the selected server stand beside the list](assets/commandpalette-showcase-search-light.png#only-light)
![The app in the dark theme: the search for web found servers, a customer and tickets at once, and the details of the selected server stand beside the list](assets/commandpalette-showcase-search-dark.png#only-dark)

A hit brings what can be done with it:

![The app in the light theme: what can be done with a server: open it, copy its IP address or restart it](assets/commandpalette-showcase-server-light.png#only-light)
![The app in the dark theme: what can be done with a server: open it, copy its IP address or restart it](assets/commandpalette-showcase-server-dark.png#only-dark)

An action can ask first:

![The app in the light theme: the palette asks before it restarts two servers, and Cancel is selected](assets/commandpalette-showcase-confirm-light.png#only-light)
![The app in the dark theme: the palette asks before it restarts two servers, and Cancel is selected](assets/commandpalette-showcase-confirm-dark.png#only-dark)

[Command palette overview](commandpalette/index.md){ .md-button .md-button--primary }
[Showcase app (demo)](commandpalette/demo.md){ .md-button }

## One app, five modules

The modules work together in one app, and outside IT too. This app for a joinery uses
[ECharts](echarts/index.md), [Gantt](gantt/index.md), [Survey](survey/index.md), [Media](media/index.md) and
[Barcode](barcode/index.md), and PowerShell connects them.

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="assets/films/workshop-light.webp" aria-label="Film: an order in a joinery" aria-describedby="film-workshop">
<source src="assets/films/workshop-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="assets/films/workshop-dark.webp" aria-label="Film: an order in a joinery" aria-describedby="film-workshop">
<source src="assets/films/workshop-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-workshop">Film without sound: five commands draw its parts. A click on walnut in the chart filters the plan and the key figures. A form takes a new order for a desk. The plan, the chart and the figures change at once, and a click on the desk in the plan shows its label with a QR code. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/joinery.ps1">joinery.ps1</a>.</figcaption>
</figure>

<small>The pictures on this page: weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with modified Copernicus Climate Change Service information ([sources and licences](https://github.com/eizedev/powershell-universal-components/blob/HEAD/docs/site/data/SOURCES.md)).</small>

## Requirements

PowerShell Universal in [a version the module supports](compatibility.md#psu), with PowerShell 7.6 or later for Pivot and
7.4 or later for the other modules, and a desktop browser. What was tested: [Compatibility](compatibility.md).

## Questions and stability

The modules are 0.x: a minor release can break things. [Upgrading](upgrading.md) says what to do then,
and [Versioning](versioning.md) what the modules treat as public interface.

Ask questions and share ideas in [GitHub Discussions](https://github.com/eizedev/powershell-universal-components/discussions). Bugs go into
[issues](https://github.com/eizedev/powershell-universal-components/issues). Each release of a component module is announced in Discussions too.

## License

MIT. The bundled libraries keep their own licenses: each module's README names them, and its
`THIRD-PARTY-NOTICES.txt` holds their texts. Icon and header are made in [eizedev/brand](https://github.com/eizedev/brand)
and licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
