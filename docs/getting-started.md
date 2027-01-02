---
description: "Install and first steps with the PowerShell Universal component modules: a first chart, your own data from SQL, REST or PowerShell objects, and the showcase apps."
---

# Getting started

## Install

In the PSU admin console: open **Manage > Modules > Discover**, search for `PowerShellUniversal.Component`
and click **Install** at each module you want. Or on the server, from the PowerShell Gallery:

```powershell
Install-PSResource -Name PowerShellUniversal.Component.ECharts
Install-PSResource -Name PowerShellUniversal.Component.Pivot
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar
Install-PSResource -Name PowerShellUniversal.Component.Perspective
Install-PSResource -Name PowerShellUniversal.Component.Survey
Install-PSResource -Name PowerShellUniversal.Component.Media
Install-PSResource -Name PowerShellUniversal.Component.Gantt
Install-PSResource -Name PowerShellUniversal.Component.Tour
Install-PSResource -Name PowerShellUniversal.Component.Barcode
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette
```

These commands install for your own account. PSU as a Windows service runs under the system account by default and does not
find the modules there: add `-Scope AllUsers`, in PowerShell as administrator (on Linux with `sudo pwsh`).

In the PowerShell Gallery: [PowerShellUniversal.Component.ECharts](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts), [PowerShellUniversal.Component.Pivot](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot), [PowerShellUniversal.Component.EventCalendar](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar), [PowerShellUniversal.Component.Perspective](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Perspective), [PowerShellUniversal.Component.Survey](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey), [PowerShellUniversal.Component.Media](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media), [PowerShellUniversal.Component.Gantt](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt), [PowerShellUniversal.Component.Tour](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour), [PowerShellUniversal.Component.Barcode](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode), [PowerShellUniversal.Component.CommandPalette](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette).

Or copy a built module folder into `Modules/<Module>/<version>/` of your PSU repository (the release
zip on GitHub has that layout). Then use the module's command in any app; PSU loads the component
when a page uses it.

## Update

How to update a module and what to change for its newest release: [Upgrading](upgrading.md).

## A first chart

An app that runs on any PSU server, without a database or an API: the PowerShell commands of the
server per verb, split into cmdlets and functions. A click on a bar shows a toast.

```powershell
New-UDApp -Title 'Commands' -Content {
    New-UDCard -Title 'PowerShell commands per verb' -Content {
        $commands = Get-Command -CommandType Cmdlet, Function | Where-Object Verb
        $top = $commands | Group-Object Verb | Sort-Object Count -Descending | Select-Object -First 10 -ExpandProperty Name
        $rows = $commands | Where-Object Verb -In $top | Group-Object Verb, CommandType | ForEach-Object {
            [pscustomobject]@{ Verb = $_.Group[0].Verb; Type = "$($_.Group[0].CommandType)"; Commands = $_.Count }
        } | Sort-Object { [array]::IndexOf($top, $_.Verb) }   # most commands first
        New-UDEChart -Data $rows -Type bar -X Verb -Y Commands -GroupBy Type -Stacked -Height 360px -OnClick {
            Show-UDToast -Message "$($EventData.name): $($EventData.value) $($EventData.seriesName)s"
        }
    }
}
```

![The quick start app in the light theme: stacked bars of PowerShell commands per verb, cmdlets and functions](assets/images/screenshot-quickstart-light.png#only-light)
![The quick start app in the dark theme: stacked bars of PowerShell commands per verb, cmdlets and functions](assets/images/screenshot-quickstart-dark.png#only-dark)

The same app is in the repository as
[examples/quickstart.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/examples/quickstart.ps1).

## With your own data

The same call. From SQL Server, for example:

```powershell
$byTeam = Invoke-Sqlcmd -Query 'SELECT Team, Priority, COUNT(*) AS Tickets FROM Tickets GROUP BY Team, Priority'
New-UDEChart -Data $byTeam -Type bar -X Team -Y Tickets -GroupBy Priority -Stacked
```

DataTables, `Invoke-RestMethod` results and PowerShell objects go in as they are; column names are
matched without regard to case. How the data is read: [ECharts: Data](echarts/data.md),
[Pivot](pivot/data.md), [Event calendar](eventcalendar/data.md), [Perspective](perspective/index.md#data).

The same rows as a report builder, where readers drag the fields into rows, columns and values, save their layouts
as templates and export to Excel:

```powershell
New-UDPivotReport -Id 'tickets' -Data (Invoke-Sqlcmd -Query 'SELECT * FROM Tickets') -Locale de-DE
```

With thousands of rows, give it a placeholder that shows the report's frame while the server builds the
data: [Pivot: loading and performance](pivot/data.md#loading-and-performance).

Or as planned work on a calendar, one row per maintenance window:

```powershell
$events = Invoke-Sqlcmd -Query 'SELECT * FROM MaintenanceWindows' |
    ConvertTo-UDEventCalendarData -Id WindowId -Title Name -Start Begins -End Ends
New-UDEventCalendar -Events $events -View TimeGridWeek
```

Or as a table readers rearrange themselves:

```powershell
New-UDPerspective -Data (Invoke-Sqlcmd -Query 'SELECT * FROM Tickets') -GroupBy Team -SplitBy Priority -Columns Id -Aggregates @{ Id = 'count' }
```

A form asks for data instead of showing it. The list of clusters follows the site:

```powershell
$clusters = @{ Berlin = 'BER-A', 'BER-B'; Hamburg = @('HAM-A') }
New-UDSurvey -Content {
    New-UDSurveyField -Name site -Type Select -Label 'Site' -Required -Options 'Berlin', 'Hamburg'
    New-UDSurveyField -Name cluster -Type Select -Label 'Cluster' -Required -LoadOptions { $clusters[[string]$EventData.Context.site] }
} -OnFinish {
    Show-UDToast -Message "Requested on $($EventData.Context.cluster)"
}
```

What a form can do: [Survey](survey/index.md).

A key figure needs its value and a label:

```powershell
New-UDNumber -Value 128 -Label 'Servers' -Change 5 -ChangeText 'since yesterday'
```

Carousels, galleries and videos: [Media](media/index.md).

### A plan

```powershell
$tasks = @(
    [pscustomobject]@{ Id = 1; Title = 'Order the hardware'; Start = '2027-03-01'; End = '2027-03-12'; Progress = 60 }
    [pscustomobject]@{ Id = 2; Title = 'Set up the cluster'; Start = '2027-03-15'; End = '2027-03-24'; DependsOn = 1 }
    [pscustomobject]@{ Id = 3; Title = 'Go live'; Start = '2027-03-26'; DependsOn = 2 }
) | ConvertTo-UDGanttData
New-UDGantt -Tasks $tasks
```

Phases, dependencies, a roadmap and editing: [Gantt charts](gantt/index.md).

A tour explains the app itself, such as on a reader's first visit: [Tour](tour/index.md).

A QR code takes a phone to a page, and a barcode a number to a hand scanner: [Barcode](barcode/index.md).

One search with Ctrl+K for pages, actions and your servers, people or tickets: [Command palette](commandpalette/index.md).

### How the modules convert data

Every module that shows data converts the rows the same way, without a call per cell. A DataTable of 1000 rows or more
whose columns hold text, numbers, booleans, GUIDs, dates or TimeSpans goes through a small C# class. The
module compiles it with `Add-Type` the first time it needs it. That takes about 2 seconds, once per PSU
process: PSU runs its apps in its own process, so once after PSU starts, not per app start. Where
`Add-Type` is not available, for example in constrained language mode, PowerShell does the same
conversion more slowly.

## Try everything

Each showcase app is a module. Install it with `Install-PSResource` ([for which account](#install)), and use its command as an app's content:

| Showcase app | Module in the PowerShell Gallery | Command |
| --- | --- | --- |
| [ECharts](demo.md): 14 pages of charts with generated and public data | [PowerShellUniversal.Component.ECharts.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.ECharts.Demo) | `New-UDEChartShowcase` |
| [Pivot](pivot/demo.md): weather data, your own files, a ticket report | [PowerShellUniversal.Component.Pivot.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Pivot.Demo) | `New-UDPivotShowcase` |
| [Event calendar](eventcalendar/demo.md): operations, team and rooms pages | [PowerShellUniversal.Component.EventCalendar.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo) | `New-UDEventCalendarShowcase` |
| [Survey](survey/demo.md): a server request, an order of several servers, a form from a table, a form from a file | [PowerShellUniversal.Component.Survey.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo) | `New-UDSurveyShowcase` |
| [Media](media/demo.md): key figures, carousels, galleries, before and after, a video | [PowerShellUniversal.Component.Media.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media.Demo) | `New-UDMediaShowcase` |
| [Gantt](gantt/demo.md): a change, a migration, a rollout and a roadmap | [PowerShellUniversal.Component.Gantt.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt.Demo) | `New-UDGanttShowcase` |
| [Tour](tour/demo.md): a machine portal that explains itself | [PowerShellUniversal.Component.Tour.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo) | `New-UDTourShowcase` |
| [Barcode](barcode/demo.md): device labels, a delivery, all types, your own content | [PowerShellUniversal.Component.Barcode.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode.Demo) | `New-UDBarcodeShowcase` |
| [Command palette](commandpalette/demo.md): an IT portal with servers, people, customers and tickets | [PowerShellUniversal.Component.CommandPalette.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette.Demo) | `New-UDCommandPaletteShowcase` |
