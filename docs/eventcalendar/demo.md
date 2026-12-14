---
title: Event calendar showcase app
description: "PowerShellUniversal.Component.EventCalendar.Demo - the showcase app of the event calendar as a module: operations with patch windows, changes and backups, a team calendar and room booking, with generated data."
---

# Event calendar showcase app

`PowerShellUniversal.Component.EventCalendar.Demo` is the showcase app of the [event calendar](index.md)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar.Demo   # installs the calendar module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.EventCalendar.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDEventCalendarShowcase
```

![Operations page in the light theme: patch windows and backup jobs on a resource timeline grouped into patching, maintenance and backup, with the details of a patch window in the panel](../assets/eventcalendar-operations-light.png#only-light)
![Operations page in the dark theme: patch windows and backup jobs on a resource timeline grouped into patching, maintenance and backup, with the details of a patch window in the panel](../assets/eventcalendar-operations-dark.png#only-dark)

| Page | What it shows |
| --- | --- |
| Operations | Opens on the week of the next patch window. Patch windows on three rings, built in PowerShell as a monthly series from patch day; changes; nightly backup jobs. The panel shows the ticket, owner, recurrence, plan, machines, the job's VMs as a table and its last ten runs. Machines, tickets and **Open in a modal** call `-OnAction`, which opens a PSU modal. Moving an event shows the `$EventData` PowerShell gets. Search, type filter and all four exports. |
| Team | Vacations, on-call duty in weekly turns and public holidays, one row per person, grouped by team; each event names its person, also in the month and list views and the exports. |
| Rooms | Room booking on a timeline of the day or the week, one row per room: select a free range in a room to book it, drag a booking to move it, Delete in the panel to remove it. `-OnCreate` and `-OnChange` check for a clash and send the stored bookings back with `Set-UDEventCalendarData`. |

All data is generated with a fixed seed, with dates counted from the current week. The public holidays
are fixed-date examples. All dates are wall-clock times without a time zone, so every reader sees them
as written. The data counts "the current week" and today by the server's clock, while
the calendar's now line and Today follow the reader's browser (`-TimeZone local`, the default;
[Data and views](data.md)). Near midnight, or for a reader in another time zone, the two can differ by
a day. Bookings stay in the server's memory for the reader's session (`$Session`) and end with it;
the app writes nothing to disk and has no sign-in.

How the pages work is on the topic pages: [Detail panel and export](panel.md) for operations,
[Data and views](data.md) for the team's all-day events, [Events and updates](events.md#editing-reports-the-script-saves)
for the booking handlers.

The source of the app is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/Apps/Showcase.ps1);
copy parts of it into your own apps.
