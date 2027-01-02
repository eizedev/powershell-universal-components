---
title: Try it live
description: "The PowerShell Universal components running live in your browser, without a PSU server: a chart, a pivot report, an event calendar, a Perspective datagrid, a form, a carousel, a Gantt chart, a guided tour, a QR code and a command palette to click, filter and fill in."
hide:
  - toc
---

# Try it live

Each example below is the real component, running in your browser without a PowerShell Universal
server. Click, filter and rearrange it as a reader of your app would.

- When the site is built, the PowerShell of each example runs with the module's real command.
  Examples that call a web service get a saved copy of its answer.
- Your browser draws the module's own component from what that command returned, as PSU does.
- A script block that would run on the server, such as `-OnClick` or `-OnEventClick`, does not run
  here. The page shows the `$EventData` it would get instead.

## ECharts

How warm is each city, month by month? Drag the zoom slider under the chart, or click a city in the
legend to hide its line.

<div class="psu-example" data-example="temperature-of-six-cities"></div>

[The code and how it works](echarts/lines-and-time.md#temperature-of-six-cities) · [ECharts overview](echarts/index.md)

--8<-- "examples/more-echarts.md"

## Pivot

Which month is warmest in which city? Drag a field into Rows, Columns or Values, filter a city, or
switch to Chart.

<div class="psu-example" data-example="weather-of-six-cities"></div>

[The code and how it works](pivot/index.md#weather-of-six-cities) · [Pivot overview](pivot/index.md)

--8<-- "examples/more-pivot.md"

## Event calendar

What does a backup job cover, and how long did its last runs take? The selected job shows its VMs and
its run times in the panel. Click another job, or switch to Month or List.

<div class="psu-example" data-example="what-does-a-backup-job-cover-and-how-long-did-its-last-runs-take" data-select="Backup databases" style="--psu-calendar-height: 900px"></div>

[The code and how it works](eventcalendar/panel.md#what-does-a-backup-job-cover-and-how-long-did-its-last-runs-take) · [Event calendar overview](eventcalendar/index.md)

--8<-- "examples/more-eventcalendar.md"

## Perspective

Does more sunshine make a day warmer, and is it the same in every city? Click Table for the 4,386 rows behind the
points, or Edit view to group, split and filter them yourself.

<div class="psu-example" data-example="how-warm-is-a-sunny-day"></div>

[The code and how it works](perspective/view.md#how-warm-is-a-sunny-day) · [Perspective overview](perspective/index.md)

--8<-- "examples/more-perspective.md"

## Survey

Which cluster can take the new machine? Choose `vc-prod`, and the next step asks for the datacenter. Choose `vc-lab`,
which has none, and that step is gone.

<div class="psu-example" data-example="which-cluster-can-take-the-new-machine"></div>

[The code and how it works](survey/dependencies.md) · [Survey overview](survey/index.md)

--8<-- "examples/more-survey.md"

## Media

What do our sites look like? Go on with the arrows, the dots or your finger.

<div class="psu-example" data-example="what-do-our-sites-look-like"></div>

[The code and how it works](media/carousel.md#what-do-our-sites-look-like) · [Media overview](media/index.md)

--8<-- "examples/more-media.md"

## Gantt

What has to happen before the new cluster goes live? Click a step to see what it waits for, or switch to Roadmap for
the phases.

<div class="psu-example" data-example="what-has-to-happen-before-the-new-cluster-goes-live" data-select="Set up the cluster"></div>

[The code and how it works](gantt/index.md#what-has-to-happen-before-the-new-cluster-goes-live) · [Gantt overview](gantt/index.md)

--8<-- "examples/more-gantt.md"

## Tour

How does a new colleague find their way around? Press Show me around. The arrow keys lead on, Escape ends it.

<div class="psu-example" data-example="how-does-a-new-colleague-find-their-way-around"></div>

[The code and how it works](tour/index.md#how-does-a-new-colleague-find-their-way-around) · [Tour overview](tour/index.md)

--8<-- "examples/more-tour.md"

## Barcode

How does a phone open the page of a device? Point its camera at the code, or save the code with the button below it.

<div class="psu-example" data-example="how-does-a-phone-open-the-page-of-a-device"></div>

[The code and how it works](barcode/index.md#how-does-a-phone-open-the-page-of-a-device) · [Barcode overview](barcode/index.md)

--8<-- "examples/more-barcode.md"

## Command palette

How does one search find servers, people and tickets? Click Search and type web. The tickets take two seconds, and the others do not wait.

<div class="psu-example" data-example="how-does-one-search-find-servers-people-and-tickets"></div>

[The code and how it works](commandpalette/search.md#how-does-one-search-find-servers-people-and-tickets) · [Command palette overview](commandpalette/index.md)

--8<-- "examples/more-commandpalette.md"
