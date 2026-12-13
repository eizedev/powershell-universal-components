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

| Page | What it shows |
| --- | --- |
| Operations | Patch windows on three rings, built in PowerShell as a monthly series from patch day; changes; nightly backup jobs. The panel shows the ticket, owner, recurrence, plan, machines, the job's VMs as a table and its last ten runs. Machines, tickets and **Open in a modal** call `-OnAction`, which opens a PSU modal. Moving an event shows the `$EventData` PowerShell gets. Search, type filter and all four exports. |
| Team | Vacations, on-call duty in weekly turns and public holidays, one row per person, grouped by team. |
| Rooms | Room booking: select a free range in a room to book it, drag a booking to move it, Delete in the panel to remove it. `-OnCreate` and `-OnChange` check for a clash and send the stored bookings back with `Set-UDEventCalendarData`. |

All data is generated with a fixed seed, with dates counted from the current week. The public holidays
are fixed-date examples. Bookings stay in the reader's session (`$Session`); the app stores nothing on
the server and has no sign-in.

The source of the app is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/Apps/Showcase.ps1);
copy parts of it into your own apps.
