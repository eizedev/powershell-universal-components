# PowerShellUniversal.Component.Gantt

A Gantt chart and roadmap for PowerShell Universal apps, built on
[SVAR React Gantt](https://github.com/svar-widgets/react-gantt). Pass the tasks as they come - a DataTable
from SQL, objects from `Invoke-RestMethod` or any PowerShell command - and the module shows them as a plan
with a table, dependencies and milestones, or as a roadmap over the quarters. A click opens a detail panel
with the fields, links and tables you give each task. Search, a type filter, XLSX, CSV and JSON export,
editing that reports to PowerShell, and the app's light and dark theme come with it.

```powershell
$tasks = Get-ProjectStep | ConvertTo-UDGanttData -Title Name -Start Begins -End Ends -Parent Phase -DependsOn After
New-UDGantt -Tasks $tasks -Search -TypeFilter -Export Xlsx, Json
```

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

**Documentation: [powershell-universal-components.eize.dev](https://powershell-universal-components.eize.dev/gantt/)** -
data, views, the detail panel, editing, export, themes and the parameter reference.

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Gantt
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.Gantt/<version>/`
of your PSU repository. Then use `New-UDGantt` in any app. To update, see
[Update](https://powershell-universal-components.eize.dev/getting-started/#update).
The module [PowerShellUniversal.Component.Gantt.Demo](https://powershell-universal-components.eize.dev/gantt/demo/)
is a showcase app in one line (`New-UDGanttShowcase`).

## Where to read on

| Topic | Page |
| --- | --- |
| Rows from SQL, REST and PowerShell, dates, dependencies, views, columns | [Data and views](https://powershell-universal-components.eize.dev/gantt/data/) |
| The detail panel, actions, search | [Detail panel](https://powershell-universal-components.eize.dev/gantt/panel/) |
| Editing, adding, deleting, live data, `Get-UDElement` | [Editing and events](https://powershell-universal-components.eize.dev/gantt/events/) |
| XLSX, CSV and the JSON with its schema | [Export](https://powershell-universal-components.eize.dev/gantt/export/) |
| Light and dark, type colours, corporate design, layout | [Themes and layout](https://powershell-universal-components.eize.dev/gantt/themes/) |
| Parameters of every command | [Reference](https://powershell-universal-components.eize.dev/gantt/reference/) |

## Security notes

Every task goes to the browser with its details and fields: leave out what readers must not see. The panel
shows data only, never markup or code, and links only to app paths, `http(s)` and `mailto`.
`$EventData` comes from the browser: treat it like user input.

## License

MIT. Includes SVAR React Gantt and its parts (MIT), React's JSX runtime (MIT), fflate (MIT) and PSU's universal-dashboard helper (ISC);
`THIRD-PARTY-NOTICES.txt` of the built module has the licence texts of SVAR, React and fflate, and names that of the helper.
