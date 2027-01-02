---
title: Event calendar
hide:
  - toc
description: "New-UDEventCalendar - a planning calendar in PSU apps: resource timeline, week, month and list, a detail panel per event, search, type filter and export, fed from SQL, REST and PowerShell objects."
---

# Event calendar

`New-UDEventCalendar` puts [EventCalendar](https://github.com/vkurko/calendar) into PSU apps. It is a
planning calendar with four views:

- a resource timeline, with one row per server, ring, person or room;
- a week, a month and a list.

A click on an event opens a detail panel. It shows the fields, links, tables and run history you give
it. Readers search, switch event types off and export what they see as JSON, CSV, XLSX or ICS. When
you give the calendar an edit handler, readers can move, resize, create and delete events. The
calendar reports each change to PowerShell, and your script saves it.

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/eventcalendar-light.webp" aria-label="Film: can we patch on Saturday?" aria-describedby="film-eventcalendar">
<source src="../assets/films/eventcalendar-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/eventcalendar-dark.webp" aria-label="Film: can we patch on Saturday?" aria-describedby="film-eventcalendar">
<source src="../assets/films/eventcalendar-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-eventcalendar">Film without sound: one command draws a Saturday with one row per server. The patches of a server lie on its full backup. A click on the backup shows how long the last runs took. The patches are dragged to a free time, and PowerShell saves it. In the month view, the reader hides the backups and exports the calendar for Outlook. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/patch-calendar.ps1">patch-calendar.ps1</a>.</figcaption>
</figure>

![The event calendar in the light theme: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel](../assets/eventcalendar-month-light.png#only-light)
![The event calendar in the dark theme: a month of backup jobs, patch windows and a storage firmware change in their type colours, with the selected backup job's VMs and a chart of its last ten runs in the panel](../assets/eventcalendar-month-dark.png#only-dark)

![The event calendar in the light theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](../assets/eventcalendar-operations-light.png#only-light)
![The event calendar in the dark theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](../assets/eventcalendar-operations-dark.png#only-dark)

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.EventCalendar](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#event-calendar){ .md-button }

## Which maintenance windows overlap this week?

--8<-- "examples/which-maintenance-windows-overlap-this-week.md"

The same calendar from SQL, with the details a click shows:

```powershell
$rings = @(
    [pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0 - Pilot'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'ring1'; Title = 'Ring 1 - Servers'; Group = 'Patching' }
    [pscustomobject]@{ Id = 'backup'; Title = 'Backup jobs'; Group = 'Backup' }
)
$events = Invoke-Sqlcmd -Query 'SELECT * FROM MaintenanceWindows' |
    ConvertTo-UDEventCalendarData -Id WindowId -Title Name -Start Begins -End Ends -Resource Ring -Type Kind -Details {
        [ordered]@{
            Ticket   = New-UDEventCalendarLink -Text $_.Change -Url "/ops/changes/$([uri]::EscapeDataString($_.Change))"
            Owner    = $_.Owner
            Machines = $_.Servers -split ',' | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
        }
    }
New-UDEventCalendar -Events $events -Resources $rings -View ResourceTimelineWeek `
    -Types ([ordered]@{ patch = 'Patch window'; backup = 'Backup' }) -Search -TypeFilter -Export Csv, Ics
```

## Where to read on

| Page | What it covers |
| --- | --- |
| [Data and views](data.md) | rows from SQL, REST and PowerShell, dates and time zones, the resource timeline, views, types |
| [Detail panel and export](panel.md) | the blocks of `-Details`, actions, search, the four export formats |
| [Events and updates](events.md) | clicks, editing, `Get-UDElement`, new data from PowerShell, PSU components in the panel, security |
| [Themes and layout](themes.md) | the `--psu-calendar-*` properties, height and narrow containers |
| [Showcase app](demo.md) | operations, team and rooms pages to click through |
| [Commands and parameters](reference.md) | every parameter, from the help |
