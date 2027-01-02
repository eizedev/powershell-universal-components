# What the modules are (and are not)

The modules add charts, a datagrid, a pivot report builder, an event calendar, a Gantt chart, forms,
pictures, videos and key figures, guided tours, QR codes and barcodes, and a search for the whole app to PowerShell Universal (PSU) apps.
Each is a PowerShell module you install on its own. You pass the data as it comes, from SQL, REST
or any PowerShell command, and the component draws it in the browser. A form works the other way: a
reader fills it in, and your script gets the answers. A tour explains the app around it, and a command palette leads through it. This page says who the
modules are for, what they are not, and what a change delivers. The [README](README.md) lists the
modules.

## Who they are for

I check every change against these three roles.

| Role | Wants | Success means |
| --- | --- | --- |
| Reader | to understand the data in an app: a chart, a grid, a pivot report, a calendar or a project plan; to fill in a form that asks only what applies; to be shown around an app they do not know yet | it reads at once, in light and dark mode, on a wide screen, and on a phone |
| App author or PSU admin | to put data into an app, or to ask for it, and run it on their PSU server | one command with the data as it comes, or with the fields of a form, no JavaScript; they decide how long a component waits for their server |
| Developer | to build on the modules: themes, template stores, reports from scripts, a change to a module | stable commands and formats, clear errors, docs that describe how it works now |

## What they are not

| Not | Instead |
| --- | --- |
| A chart, pivot, calendar, Gantt, grid, form, tour, barcode or command palette engine of their own | Apache ECharts, pivotkit, EventCalendar, SVAR React Gantt, Perspective, SurveyJS, Swiper, Video.js, driver.js, bwip-js and kbar draw. The modules connect them to PSU |
| A replacement for PSU's own forms | `New-UDForm` and `New-UDStepper` stay the choice for a form whose fields are always the same and that takes one entry ([when they are enough](docs/survey/index.md#next-to-psus-own-form)) |
| A replacement for PSU's own cards and pictures | `New-UDCard` and `New-UDImage` stay the choice for one card and one picture ([when they are enough](docs/media/index.md#next-to-psus-own-components)) |
| Access control for data | remove the rows and columns a reader must not see before `-Data` |
| A UI framework next to PSU's | the components use the React that PSU provides and follow PSU's light and dark theme |
| A product of Devolutions | an independent, MIT-licensed project |

## What every view answers

Every chart, live example, screenshot and demo page answers one question a reader has,
or shows one problem solved. Its title or caption names that question. First the
question, then the data, then the form: when a view cannot show its answer at first
sight, change the form (another view, fewer rows, a selected item), not only its size.
A screenshot never shows an empty or default state.

## What a change delivers

A change makes the product better for at least one of the three roles and keeps the
promises on the [versioning page](docs/versioning.md). [CONTRIBUTING.md](CONTRIBUTING.md) has the steps and checks.
