---
title: Event calendar showcase app
description: "PowerShellUniversal.Component.EventCalendar.Demo - the showcase app of the event calendar as a module: operations with patch windows, changes and backups, a team calendar and room booking, with generated data."
---

# Event calendar showcase app

`PowerShellUniversal.Component.EventCalendar.Demo` is the showcase app of the [event calendar](index.md)
as a module. Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar.Demo   # installs the calendar module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.EventCalendar.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDEventCalendarShowcase
```

The Operations page answers "what runs on the evening of the next patch window, and what does a backup that night cover?":

![Operations page in the light theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](../assets/eventcalendar-operations-light.png#only-light)
![Operations page in the dark theme: the evening of a patch window on a resource timeline grouped into patching, maintenance and backup: the Ring 0 window and that night's backup jobs, with the selected file server backup's VMs in a widened panel](../assets/eventcalendar-operations-dark.png#only-dark)

The app has three pages:

- **Operations** opens on the week of the next patch window. It shows patch windows on three rings,
  changes and nightly backup jobs. The patch windows are a monthly series from patch day, built in
  PowerShell. The panel shows the ticket, owner, recurrence, plan and machines, and for a backup job
  its VMs as a table and its last ten runs. Machines, tickets and **Open in a modal** call
  `-OnAction`, which opens a PSU modal. Moving an event shows the `$EventData` PowerShell gets.
  Search, the type filter and all four exports are on.
- **Team** shows vacations, on-call duty and public holidays, one row per person.
- **Rooms** shows room bookings on a timeline, one row per room, with booking, moving and deleting.

How the pages work is on the topic pages: [Detail panel and export](panel.md) for operations,
[Data and views](data.md) for the team's all-day events, and
[Events and updates](events.md#editing-reports-the-script-saves) for the booking handlers.

Details:

- All data is generated with a fixed seed, with dates counted from the current week. The public
  holidays are fixed-date examples.
- All dates are wall-clock times without a time zone, so every reader sees them as written.
- The data counts the current week and today by the server's clock. The now line and Today follow
  the reader's browser (`-TimeZone local`, the default; [Data and views](data.md)). Near midnight, or
  in another time zone, the two can differ by a day.
- Bookings stay in the server's memory for the reader's session (`$Session`) and end with it. The
  app writes nothing to disk and has no sign-in.

The source of the app is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/Apps/Showcase.ps1);
copy parts of it into your own apps.

- **The whole app:** copy `Showcase.ps1` and
  [Read-RoomBooking.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/Apps/Read-RoomBooking.ps1),
  which checks a booking, into one folder. The app's content is then `& '<folder>/Showcase.ps1'`.
- **Only the Rooms page:** copy the page (`New-UDPage -Name 'Rooms'`), the dates at the top of
  `Showcase.ps1` and the region "Rooms data" into your script. Put `Read-RoomBooking.ps1` next to it.
