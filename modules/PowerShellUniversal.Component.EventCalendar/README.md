# PowerShellUniversal.Component.EventCalendar

A planning calendar for PowerShell Universal apps, built on [EventCalendar](https://github.com/vkurko/calendar).
Pass the events as they come - a DataTable from SQL, objects from `Invoke-RestMethod` or any PowerShell
command - and the calendar shows them on a resource timeline, a week, a month or a list. A click opens a
detail panel with the fields, links, tables and run history you give each event. Search, a type filter,
JSON, CSV, XLSX and ICS export, editing that reports to PowerShell, and the app's light and dark theme
come with it.

```powershell
$rings = 'Ring 0', 'Ring 1', 'Ring 2'   # the names in the column Ring
$events = Get-PatchWindow | ConvertTo-UDEventCalendarData -Id WindowId -Title Name -Start Begins -End Ends -Resource Ring -Type Kind
New-UDEventCalendar -Events $events -Resources $rings -View ResourceTimelineWeek -Search -TypeFilter -Export Csv, Ics
```

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

**Documentation: [powershell-universal-components.eize.dev](https://powershell-universal-components.eize.dev/eventcalendar/)** -
data, views, the detail panel, events, themes and the parameter reference.

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.EventCalendar/<version>/`
of your PSU repository. Then use `New-UDEventCalendar` in any app. To update, see
[Update](https://powershell-universal-components.eize.dev/getting-started/#update).
The module
[PowerShellUniversal.Component.EventCalendar.Demo](https://powershell-universal-components.eize.dev/eventcalendar/demo/)
is a showcase app in one line (`New-UDEventCalendarShowcase`).

## Where to read on

| Topic | Page |
| --- | --- |
| Rows from SQL, REST and PowerShell, dates, resources, views, types | [Data and views](https://powershell-universal-components.eize.dev/eventcalendar/data/) |
| The detail panel, actions, search, export | [Detail panel and export](https://powershell-universal-components.eize.dev/eventcalendar/panel/) |
| Clicks, editing, actions, `Get-UDElement`, live data | [Events and updates](https://powershell-universal-components.eize.dev/eventcalendar/events/) |
| Light and dark, type colours, corporate design, layout | [Themes and layout](https://powershell-universal-components.eize.dev/eventcalendar/themes/) |
| Parameters of every command | [Reference](https://powershell-universal-components.eize.dev/eventcalendar/reference/) |

## Security notes

Every event goes to the browser with all its details: leave out what readers must not see. The panel
shows data only, never markup or code, and links only to app paths, `http(s)` and `mailto`.
`$EventData` comes from the browser: treat it like user input.

## License

MIT. Includes EventCalendar (MIT), Svelte (MIT), fflate (MIT) and PSU's universal-dashboard helper (ISC);
their licence texts are in `THIRD-PARTY-NOTICES.txt` of the built module.
