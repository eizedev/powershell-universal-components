<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="powershell-universal-components" height="90">
  </picture>
</p>

<h3 align="center">Charts, reports, plans, forms and more for your PowerShell Universal apps.<br>Built, filled and controlled from PowerShell.</h3>

<p align="center">
  <a href="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml"><img src="https://github.com/eizedev/powershell-universal-components/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.powershellgallery.com/profiles/Eizedev"><img src="https://img.shields.io/badge/PowerShell%20Gallery-eizedev-0078d4" alt="PowerShell Gallery"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT"></a>
</p>

<p align="center"><a href="https://powershell-universal-components.eize.dev/try/"><b>Try it live</b></a> · <a href="#quick-start">Quick start</a> ·
<a href="https://powershell-universal-components.eize.dev/">Documentation</a> · <a href="https://powershell-universal-components.eize.dev/compatibility/">Compatibility</a> ·
<a href="https://github.com/eizedev/powershell-universal-components/releases">Releases</a></p>

[PowerShell Universal](https://devolutions.net/powershell-universal/) (PSU) by Devolutions turns PowerShell scripts into
web apps, APIs and scheduled jobs. It brings buttons, tables, forms and simple charts. The modules here go further: each one adds
something PSU cannot do yet, or takes something it has a good step further. They build on well-known open-source libraries, install one by one and are free (MIT).

### Table of contents

- **Modules:** [ECharts](#echarts) · [Pivot](#pivot) · [EventCalendar](#eventcalendar) · [Perspective](#perspective) · [Survey](#survey) ·
  [Media](#media) · [Gantt](#gantt) · [Tour](#tour) · [Barcode](#barcode) · [Command palette](#command-palette)
- **Also on this page:** [One app, five modules](#one-app-five-modules) · [Try a demo app](#try-a-demo-app) · [Quick start](#quick-start) ·
  [Questions and help](#questions-and-help) · [Development](#development) · [License](#license)

<a href="https://powershell-universal-components.eize.dev/assets/readme/operations-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/operations-dark.webp"><img src="docs/assets/readme/operations-light.webp" alt="A PSU app for backups, recorded: a click on the key figure of the failed backup starts a tour to the red bar in the chart. The bar opens the job's last runs and its VMs with their errors. The calendar shows a patch window on the same VM at the same time, and the pivot report shows that 42 % of the backups during maintenance fail, against 1 % otherwise" width="100%"></picture></a>

<p align="center"><sub>The whole app: <a href="examples/backup-operations.ps1">backup-operations.ps1</a></sub></p>

<h3 align="center">One backup failed last night, and one number turned red.<br>What was the cause? Four clicks later, you know.</h3>

<p align="center">Key figures, a tour, a chart, a calendar and a pivot report, working together with PSU's own table and modal.<br>All of it is one app, written in PowerShell.</p>

**Why these modules**

- **Your data as it comes.** SQL results, REST answers, CSV files, hashtables, the output of any PowerShell command: pass it in and name the
  columns. Dates, time spans and empty database fields are taken care of.
- **At home in PSU.** They are PSU components like any other. Put them into cards, pages and modals, run PowerShell on a click. Their
  parameters are named like those of PSU's own commands.
- **Made to work together.** A click in a chart can filter a plan, and an order in the plan can open its label, all in one short script.
- **The library, not a small part of it.** Each command brings as much of its library to PowerShell as it can, so that your idea is
  a parameter and not a feature request.
- **One look.** Light and dark theme follow the app. Set your colours and fonts [once for all of them](https://powershell-universal-components.eize.dev/echarts/themes/) with
  design tokens (Perspective keeps its own look).
- **Held to one standard.** [The module standard](https://powershell-universal-components.eize.dev/development/module-standard/) says what every module has to offer, from export to
  keyboard use. New modules meet it from the start, the older ones are catching up. Tests run on every change, and changelogs name every breaking change.

## Modules

### ECharts

**Charts that answer.** `New-UDEChart` draws 32 chart types, from bars and lines to network graphs and KPI matrices. Readers zoom, compare, switch
the type and export. A click runs your PowerShell, such as opening the details or filtering the page.
Averages, trends and limits take one parameter each. Built on [Apache ECharts](https://echarts.apache.org/).

[Try it live](https://powershell-universal-components.eize.dev/try/#echarts) · [Docs](https://powershell-universal-components.eize.dev/echarts/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts)

**Demo app** with 14 pages of charts:<br>install [PowerShellUniversal.Component.ECharts.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo), then create an app with `New-UDEChartShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/echarts-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/echarts-dark.webp"><img src="docs/assets/readme/echarts-light.webp" alt="ECharts, recorded: one command draws the tickets per day and team. The reader switches between bars and lines, zooms into the week with the peak, hides a team, and clicks the highest bar: 96 of 130 tickets are about VPN. Selecting that week filters PSU's table below, then the chart is exported to Excel" width="100%"></picture></a>

<sub>The app in the film: [service-desk.ps1](examples/service-desk.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-treemap-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-treemap-dark.webp"><img src="docs/assets/readme/chart-treemap-light.webp" alt="Treemap: the size of folders, read with Get-ChildItem" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-heatmap-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-heatmap-dark.webp"><img src="docs/assets/readme/chart-heatmap-light.webp" alt="Heatmap: the share of assets each source knows, in shades of blue" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-sankey-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-sankey-dark.webp"><img src="docs/assets/readme/chart-sankey-light.webp" alt="Sankey: how many servers of each customer have a backup and an EDR agent" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-network-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-network-dark.webp"><img src="docs/assets/readme/chart-network-light.webp" alt="Network graph: services, VMs, hosts and datastores and what depends on what" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-matrix-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-matrix-dark.webp"><img src="docs/assets/readme/chart-matrix-light.webp" alt="Matrix: six key figures of six customers as small charts" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-chord-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-chord-dark.webp"><img src="docs/assets/readme/chart-chord-light.webp" alt="Chord: which sources share assets" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-incident-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-incident-dark.webp"><img src="docs/assets/readme/chart-incident-light.webp" alt="Line that turns red above the limit, with the incident marked" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-trend-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-trend-dark.webp"><img src="docs/assets/readme/chart-trend-light.webp" alt="Storage growth with a forecast beyond the installed capacity" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/readme/chart-bump-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/chart-bump-dark.webp"><img src="docs/assets/readme/chart-bump-light.webp" alt="Bump chart: how the customers' ranks change from month to month" width="32%"></picture></a>

### Pivot

**A report builder like Excel's PivotTable, inside your app.** You pass the data to `New-UDPivotReport`. Readers build the report: they drag fields,
group dates, switch between table and chart, and click a number to see the rows behind it. They save their views, copy a link that opens
the same view for a colleague, export to Excel, and print or save as PDF. Your scripts can write the same reports on a schedule.
Built on [pivotkit](https://pivotkit.eize.dev/), our own report builder ([live demo](https://pivotkit.eize.dev/demo/)).

[Try it live](https://powershell-universal-components.eize.dev/try/#pivot) · [Docs](https://powershell-universal-components.eize.dev/pivot/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot)

**Demo app** with weather data, your own files and a ticket report:<br>install [PowerShellUniversal.Component.Pivot.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot.Demo), then create an app with `New-UDPivotShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/pivot/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/pivot-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/pivot-dark.webp"><img src="docs/assets/readme/pivot-light.webp" alt="A pivot report on weather data, recorded: the reader drags fields into the report, colours the averages, shows table and chart side by side, keeps only Europe, opens the rows behind a number, saves the view and exports it to Excel" width="100%"></picture></a>

<sub>The app in the film: [weather.ps1](examples/weather.ps1). Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), changed. Contains modified Copernicus Climate Change Service information.</sub>

<a href="https://powershell-universal-components.eize.dev/assets/pivot-weather-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/pivot-weather-dark.png"><img src="docs/assets/pivot-weather-light.png" alt="Pivot: mean temperature per month and city, with the fields of the report on top, the table as a colour scale and the chart beside it" width="100%"></picture></a>

### EventCalendar

**What happens when, and what is behind it.** `New-UDEventCalendar` shows maintenance windows, on-call duty or rooms as a timeline per server or
team, a week, a month or a list. A click opens a panel with the details: steps, links, tables, even a chart. Readers search, filter and export, also as ICS for Outlook.
Built on [EventCalendar](https://github.com/vkurko/calendar).

[Try it live](https://powershell-universal-components.eize.dev/try/#event-calendar) · [Docs](https://powershell-universal-components.eize.dev/eventcalendar/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar)

**Demo app** with patch windows, changes and backups, a team calendar and room booking:<br>install [PowerShellUniversal.Component.EventCalendar.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo), then create an app with `New-UDEventCalendarShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/eventcalendar/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/eventcalendar-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/eventcalendar-dark.webp"><img src="docs/assets/readme/eventcalendar-light.webp" alt="A plan of a Saturday with one row per server, recorded: the patches of a server lie on its full backup. A click on the backup shows how long the last runs took. The patches are dragged to a free time and PowerShell saves it. Then the month without the backups, and the export for Outlook" width="100%"></picture></a>

<sub>The app in the film: [patch-calendar.ps1](examples/patch-calendar.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/eventcalendar-month-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/eventcalendar-month-dark.png"><img src="docs/assets/eventcalendar-month-light.png" alt="Event calendar: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel" width="100%"></picture></a>

### Perspective

**A data table for many rows.** With `New-UDPerspective`, readers group, split, filter and sort tens of thousands of rows
themselves, and switch from the table to a chart.
Built on [Perspective](https://perspective-dev.github.io/), an open-source tool to analyse large data in the browser.

[Try it live](https://powershell-universal-components.eize.dev/try/#perspective) · [Docs](https://powershell-universal-components.eize.dev/perspective/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Perspective)

<a href="https://powershell-universal-components.eize.dev/assets/perspective-weather-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/perspective-weather-dark.png"><img src="docs/assets/perspective-weather-light.png" alt="Perspective: 4,386 days as points, hours of sunshine against temperature, one chart per city" width="49%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/perspective-editor-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/perspective-editor-dark.png"><img src="docs/assets/perspective-editor-light.png" alt="Perspective: the hours of sunshine per month and city as a heatmap, with the editor open in which readers rearrange it" width="49%"></picture></a>

### Survey

**Forms that think along.** `New-UDSurvey` runs the whole form: steps, back and next, checks and a last review. You write only the fields and
what happens with the answers. PowerShell fills each list to fit the answers before it, steps that do not apply disappear, and one form can order several servers.
Built on the [SurveyJS Form Library](https://github.com/surveyjs/survey-library). [When PSU's own form is enough](https://powershell-universal-components.eize.dev/survey/#next-to-psus-own-form)

[Try it live](https://powershell-universal-components.eize.dev/try/#survey) · [Docs](https://powershell-universal-components.eize.dev/survey/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey)

**Demo app** with a server request, an order of several servers, and forms from a table or a file:<br>install [PowerShellUniversal.Component.Survey.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo), then create an app with `New-UDSurveyShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/survey/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/survey-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/survey-dark.webp"><img src="docs/assets/readme/survey-light.webp" alt="An order form, recorded: the first server gets a name, an environment and a size. The second server is for production, so the form also asks for a maintenance window. Its name is the same by mistake and PowerShell refuses it. With the right name comes the review, then the order" width="100%"></picture></a>

<sub>The app in the film: [server-order.ps1](examples/server-order.ps1)</sub>

### Media

**A start page people like to open.** Header pictures, key figures that roll to their value and videos, finished without any styling. Five commands, built on
[NumberFlow](https://number-flow.barvian.me/), [Swiper](https://swiperjs.com/), [Video.js](https://videojs.org/) and other open-source libraries:

- `New-UDNumber`: a key figure that counts up to its value, with its change
- `New-UDCarousel`: slides with pictures or PSU components that readers swipe through
- `New-UDGallery`: many pictures side by side, each in full size after a click
- `New-UDImageCompare`: before and after, two pictures with a line to drag between them
- `New-UDVideo`: a video player with subtitles

[Try it live](https://powershell-universal-components.eize.dev/try/#media) · [Docs](https://powershell-universal-components.eize.dev/media/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media)

**Demo app** with a start page, key figures, carousels, galleries, before and after, and a video:<br>install [PowerShellUniversal.Component.Media.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media.Demo), then create an app with `New-UDMediaShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/media/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/media-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/media-dark.webp"><img src="docs/assets/readme/media-light.webp" alt="A page about the move of a server room, recorded: the reader pages through the sites, and the key figures below roll to the values of the chosen one. A line dragged across the racks shows them before and after. A picture opens in full size, is enlarged and followed by a slideshow. A film plays, with subtitles in another language and a higher speed, and at its end the number of views goes up" width="100%"></picture></a>

<sub>The app in the film: [server-rooms.ps1](examples/server-rooms.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/media-showcase-start-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-showcase-start-dark.png"><img src="docs/assets/media-showcase-start-light.png" alt="Media: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/media-carousel-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-carousel-dark.png"><img src="docs/assets/media-carousel-light.png" alt="Media: pictures of six sites in a coverflow carousel, the one in the middle in front and its neighbours turned at the sides" width="49%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/media-video-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/media-video-dark.png"><img src="docs/assets/media-video-light.png" alt="Media: the video player with subtitles, settings, picture in picture and full screen" width="49%"></picture></a>

### Gantt

**Project plans and roadmaps in the browser.** `New-UDGantt` shows who does what by when, and which tasks depend on others. Readers drag bars, draw
dependencies and add tasks, and your script saves each change. Export to Excel, CSV and JSON.
Built on [SVAR React Gantt](https://github.com/svar-widgets/react-gantt), an open-source Gantt chart.

[Try it live](https://powershell-universal-components.eize.dev/try/#gantt) · [Docs](https://powershell-universal-components.eize.dev/gantt/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt)

**Demo app** with a change in days, a migration to edit, a rollout in rings and a roadmap:<br>install [PowerShellUniversal.Component.Gantt.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt.Demo), then create an app with `New-UDGanttShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/gantt/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/gantt-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/gantt-dark.webp"><img src="docs/assets/readme/gantt-light.webp" alt="The plan of a data-centre move, recorded: the delivery is dragged three days later, and the next step gets a warning sign. Its details say what does not fit. After it is moved too, the sign is gone. Then the roadmap and the export to Excel" width="100%"></picture></a>

<sub>The app in the film: [data-centre-move.ps1](examples/data-centre-move.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/gantt-days-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-days-dark.png"><img src="docs/assets/gantt-days-light.png" alt="Gantt: a change as a short plan in days, with what comes before and after it" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/gantt-plan-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-plan-dark.png"><img src="docs/assets/gantt-plan-light.png" alt="Gantt: a server migration over four months, with phases, dependencies, owners and progress" width="49%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/gantt-roadmap-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/gantt-roadmap-dark.png"><img src="docs/assets/gantt-roadmap-light.png" alt="Gantt: the initiatives of a year as a roadmap over the quarters, with goal, budget and steps of the selected one in the panel" width="49%"></picture></a>

### Tour

**An app that explains itself.** `New-UDTour` greets readers on their first visit, leads them through menus and pages, and remembers who has seen it.
A step can wait until the reader has done it. Hints point at what is new, and a checklist keeps the first steps at hand.
Built on [driver.js](https://driverjs.com/), an open-source library that highlights parts of a page.

[Try it live](https://powershell-universal-components.eize.dev/try/#tour) · [Docs](https://powershell-universal-components.eize.dev/tour/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour)

**Demo app** with a machine portal that explains itself:<br>install [PowerShellUniversal.Component.Tour.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo), then create an app with `New-UDTourShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/tour/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/tour-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/tour-dark.webp"><img src="docs/assets/readme/tour-light.webp" alt="A checklist for the first day, recorded: its first item starts a tour, which waits until the reader clicks the button New machine and goes on in the window that opens. At the end the item is ticked off" width="100%"></picture></a>

<sub>The app in the film: [machine-portal.ps1](examples/machine-portal.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-steps-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-steps-dark.png"><img src="docs/assets/tour-showcase-steps-light.png" alt="Tour: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-order-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-order-dark.png"><img src="docs/assets/tour-showcase-order-light.png" alt="Tour: the tour points at the field Name of an order form and says that srv-web01 is taken" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-attention-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-attention-dark.png"><img src="docs/assets/tour-showcase-attention-light.png" alt="Tour: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/tour-showcase-checklist-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-showcase-checklist-dark.png"><img src="docs/assets/tour-showcase-checklist-light.png" alt="Tour: a hint at the button Export says what is new, and the checklist shows the first of three steps as done" width="32%"></picture></a>

### Barcode

**QR codes and barcodes.** `New-UDBarcode` draws 16 types: a link for a phone, a serial number for a hand scanner, a label for a
parcel. Add your logo and colours, and save it as PNG or SVG.
If a type cannot hold your text, you get an error instead of a wrong label.
Built on [bwip-js](https://github.com/metafloor/bwip-js), an open-source barcode generator.

[Try it live](https://powershell-universal-components.eize.dev/try/#barcode) · [Docs](https://powershell-universal-components.eize.dev/barcode/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode)

**Demo app** with device labels, a delivery, all types and your own content:<br>install [PowerShellUniversal.Component.Barcode.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode.Demo), then create an app with `New-UDBarcodeShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/barcode/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-assets-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-assets-dark.png"><img src="docs/assets/barcode-showcase-assets-light.png" alt="Barcode: a list of devices, and beside it the label of the chosen one with a QR code, a logo and a barcode" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-types-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-types-dark.png"><img src="docs/assets/barcode-showcase-types-light.png" alt="Barcode: all 16 types of codes, each with a sentence on what it is for" width="49%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/barcode-showcase-refused-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/barcode-showcase-refused-dark.png"><img src="docs/assets/barcode-showcase-refused-light.png" alt="Barcode: Code 128 refuses a text with an umlaut, and the message says which types take it" width="49%"></picture></a>

### Command palette

**One search for the whole app.** `New-UDCommandPalette` opens with Ctrl+K and finds the app's pages, runs actions and searches your servers,
people or tickets on the server. Several systems are searched at once, and a slow one does not hold up the others.
A hit shows its details and what can be done with it.
Built on [kbar](https://github.com/timc1/kbar), an open-source command menu for React.

[Try it live](https://powershell-universal-components.eize.dev/try/#command-palette) · [Docs](https://powershell-universal-components.eize.dev/commandpalette/) · [PowerShell Gallery](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette)

**Demo app** with an IT portal for servers, people, customers and tickets:<br>install [PowerShellUniversal.Component.CommandPalette.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette.Demo), then create an app with `New-UDCommandPaletteShowcase`. [How to start it](#try-a-demo-app) · [What it shows](https://powershell-universal-components.eize.dev/commandpalette/demo/)

<a href="https://powershell-universal-components.eize.dev/assets/readme/commandpalette-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/commandpalette-dark.webp"><img src="docs/assets/readme/commandpalette-light.webp" alt="A helpdesk app, recorded: Ctrl+K opens the palette. Three letters find servers, people, a customer and tickets at once, while a slow archive still searches. A hit leads to the page of its server. A ticket opens in a modal, and a button there takes it. The key ? shows what can be searched and all keys, and g then s leads to the servers. A click on an IP address finds the three servers that share it. At the end the palette changes the design and starts a tour" width="100%"></picture></a>

<sub>The app in the film: [helpdesk.ps1](examples/helpdesk.ps1)</sub>

<a href="https://powershell-universal-components.eize.dev/assets/commandpalette-showcase-search-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/commandpalette-showcase-search-dark.png"><img src="docs/assets/commandpalette-showcase-search-light.png" alt="Command palette: the search for web found servers, a customer and tickets at once, and the details of the selected server stand beside the list" width="100%"></picture></a>

<a href="https://powershell-universal-components.eize.dev/assets/commandpalette-showcase-server-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/commandpalette-showcase-server-dark.png"><img src="docs/assets/commandpalette-showcase-server-light.png" alt="Command palette: what can be done with a server: open it, copy its IP address or restart it" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/commandpalette-showcase-confirm-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/commandpalette-showcase-confirm-dark.png"><img src="docs/assets/commandpalette-showcase-confirm-light.png" alt="Command palette: the palette asks before it restarts two servers, and Cancel is selected" width="32%"></picture></a>
<a href="https://powershell-universal-components.eize.dev/assets/commandpalette-showcase-start-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/commandpalette-showcase-start-dark.png"><img src="docs/assets/commandpalette-showcase-start-light.png" alt="Command palette: the open palette with what was used last, and the prefixes that search in one place only" width="32%"></picture></a>

## One app, five modules

**It works outside IT too.** A joinery takes a new order in a form. The chart, the plan and the key figures follow, and a click on the piece shows
its label with a QR code. ECharts, Gantt, Survey, Media and Barcode share one PSU app, and PowerShell connects them.

<a href="https://powershell-universal-components.eize.dev/assets/readme/workshop-light.webp"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/workshop-dark.webp"><img src="docs/assets/readme/workshop-light.webp" alt="An app for a joinery, recorded: a click on walnut in the chart filters the plan and the key figures. A form takes a new order for a desk. The plan, the chart and the figures change at once, and a click on the desk in the plan shows its label with a QR code" width="100%"></picture></a>

<sub>The whole app: [joinery.ps1](examples/joinery.ps1). [All example apps](examples/README.md) and how to try one</sub>

## Try a demo app

Every module except Perspective has a demo app. It runs on your own server and brings its data along. The demo app is a module too,
and it installs the module it shows. You need what the [Quick start](#quick-start) names.

These are the two steps for the command palette. For another module, take the names from its section above.

**1. Install it,** in PowerShell as administrator on the server. If PSU runs under your own account and not as the default service, leave out `-Scope AllUsers`; then you need no administrator.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette.Demo -Scope AllUsers
```

**2. Create an app.** Open **Build > Apps > Create App**, replace its code with this one line, save, and choose **View App**.

```powershell
New-UDCommandPaletteShowcase
```

The demo apps have no sign-in. Protect them before other people can reach them: the one for ECharts shows processes and folders of the server.

[All demo apps and their commands](https://powershell-universal-components.eize.dev/getting-started/#try-everything)

## Quick start

You need [a supported version of PSU](https://powershell-universal-components.eize.dev/compatibility/#psu) and PowerShell 7.6 or later.
Older versions of PSU will probably work too, but we do not recommend them: the modules are not tested there.
New to PSU? Start with [its own guide](https://docs.devolutions.net/powershell-universal/get-started).

**1. Install the modules.** In the PSU admin console, open **Manage > Modules > Discover**, search for
`PowerShellUniversal.Component` and click **Install** at ECharts, Pivot and Media.

<a href="https://powershell-universal-components.eize.dev/assets/readme/install-light.png"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/install-dark.png"><img src="docs/assets/readme/install-light.png" alt="The Discover tab of the PSU admin console after a search for the ECharts module, with the Install button beside it" width="100%"></picture></a>

Or in PowerShell as administrator on the server. If PSU runs under your own account and not as the default service, leave out `-Scope AllUsers`; then you need no administrator.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts, PowerShellUniversal.Component.Pivot, PowerShellUniversal.Component.Media -Scope AllUsers
```

**2. Create an app.** Open **Build > Apps > Create App**, replace its code with this, save, and choose **View App**.
It needs no data of your own: it counts the PowerShell commands on your server.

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

**3. Use your own data.** Any list of objects works. This app brings three tickets of its own, so it runs as it is:

```powershell
New-UDApp -Title 'Tickets' -Content {
    $tickets = 'Id,Team,Priority,Title,Opened,Due',
        '1,Network,High,Replace the core switch,2027-01-11,2027-01-15',
        '2,Servers,Low,Clean up old snapshots,2027-01-12,2027-01-22',
        '3,Servers,High,Renew the certificates,2027-01-13,2027-01-14' | ConvertFrom-Csv
    New-UDEChart -Data $tickets -Type bar -X Team -GroupBy Priority -Aggregate Count -Stacked
    New-UDPivotReport -Id 'tickets' -Data $tickets -View @{ rows = @('Team'); cols = @('Priority'); values = @(@{ field = 'Title'; agg = 'count' }) }
    # with the modules EventCalendar and Gantt installed, the same tickets as a calendar and as a plan:
    # New-UDEventCalendar -Events ($tickets | ConvertTo-UDEventCalendarData -Start Opened -End Due) -View DayGridMonth -Date '2027-01-11'
    # New-UDGantt -Tasks ($tickets | ConvertTo-UDGanttData -Start Opened -End Due -Type Priority)
}
```

For real data, replace the lines of `$tickets`, for example with `Import-Csv`, `Invoke-RestMethod` or `Invoke-Sqlcmd` (from Microsoft's
module [SqlServer](https://www.powershellgallery.com/packages/SqlServer)). [Getting started](https://powershell-universal-components.eize.dev/getting-started/) shows each module with SQL, REST and PowerShell.

> [!NOTE]
> The modules are 0.x: a minor release can break things. Each break is marked **Breaking** in the module's `CHANGELOG.md`, and
> [Upgrading](https://powershell-universal-components.eize.dev/upgrading/) says what to do. [Versioning](https://powershell-universal-components.eize.dev/versioning/) lists the public interface.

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
