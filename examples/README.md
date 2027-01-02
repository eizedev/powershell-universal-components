# Example apps

The apps behind the films in the [README](../README.md). Each one is a single file that you can copy, run and read.

| App | What it shows | Modules | Film |
| --- | --- | --- | --- |
| [backup-operations.ps1](backup-operations.ps1) | Why did a backup fail last night? From a red key figure to the cause | ECharts, EventCalendar, Media, Pivot, Tour | [Film](https://powershell-universal-components.eize.dev/assets/readme/operations-light.webp) |
| [joinery.ps1](joinery.ps1) | A form takes an order, and the chart, the plan and the key figures follow | Barcode, ECharts, Gantt, Media, Survey | [Film](https://powershell-universal-components.eize.dev/assets/readme/workshop-light.webp) |
| [service-desk.ps1](service-desk.ps1) | Why did the tickets go up? A chart that filters a table and explains a day | ECharts | [Film](https://powershell-universal-components.eize.dev/assets/readme/echarts-light.webp) |
| [weather.ps1](weather.ps1) | How warm is Europe? A pivot report that readers build themselves | Pivot | [Film](https://powershell-universal-components.eize.dev/assets/readme/pivot-light.webp) |
| [patch-calendar.ps1](patch-calendar.ps1) | Can we patch on Saturday? Backups, patches and changes, one row per server | EventCalendar | [Film](https://powershell-universal-components.eize.dev/assets/readme/eventcalendar-light.webp) |
| [server-order.ps1](server-order.ps1) | A form for one or more servers, checked by PowerShell | Survey | [Film](https://powershell-universal-components.eize.dev/assets/readme/survey-light.webp) |
| [server-rooms.ps1](server-rooms.ps1) | A carousel that sets key figures, before and after, a gallery and a video | Media | [Film](https://powershell-universal-components.eize.dev/assets/readme/media-light.webp) |
| [data-centre-move.ps1](data-centre-move.ps1) | The delivery is late: which task does that move? | Gantt | [Film](https://powershell-universal-components.eize.dev/assets/readme/gantt-light.webp) |
| [helpdesk.ps1](helpdesk.ps1) | Someone calls about a server: one search from any page leads to the server, the ticket or the customer | CommandPalette, Tour | [Film](https://powershell-universal-components.eize.dev/assets/readme/commandpalette-light.webp) |
| [machine-portal.ps1](machine-portal.ps1) | A checklist and a tour for the first day | Tour | [Film](https://powershell-universal-components.eize.dev/assets/readme/tour-light.webp) |

## Try one

1. Install the modules the app needs, as the [Quick start](../README.md#quick-start) shows. Their full names are at the top of each file.
2. In the PSU admin console, open **Build > Apps > Create App** and replace the code of the new app with the file.
3. Save, and choose **View App**.

The comment at the top of each file says how its parts work together.
Two apps load something from the internet:

- `weather.ps1`: the PSU server loads [data/weather.csv](data/weather.csv) from GitHub when the app starts.
- `server-rooms.ps1`: the reader's browser loads the pictures and the video from the documentation site.

Each module also has a showcase app and small examples of its own: see its [documentation](https://powershell-universal-components.eize.dev/).

## The weather data

`data/weather.csv` holds the daily weather of 14 cities from 2023 to 2025. Weather data by [Open-Meteo.com](https://open-meteo.com/),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The file is not covered by the MIT licence of the code.
If you publish the data or a report made from it, keep this credit.

Contains modified Copernicus Climate Change Service information 2026 and ECMWF IFS data.
Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.
ERA5: doi:10.24381/cds.adbb2d47, ERA5-Land: doi:10.24381/cds.e2161bac.

Changed: sunshine in hours instead of seconds, a rain day is a day with at least 1 mm, and country, continent and season were added.
The file is an extract of [pivotkit's snapshot](https://github.com/eizedev/pivotkit/blob/30d4c99d/examples/playground/data/SOURCES.md), fetched in November 2026:
the same rows, with eight of its eleven columns.
