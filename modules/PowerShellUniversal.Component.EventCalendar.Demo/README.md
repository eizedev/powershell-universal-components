# PowerShellUniversal.Component.EventCalendar.Demo

The showcase app of [PowerShellUniversal.Component.EventCalendar](https://powershell-universal-components.eize.dev/eventcalendar/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.EventCalendar.Demo   # installs the calendar module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.EventCalendar.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.EventCalendar.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDEventCalendarShowcase
```

Three pages: operations (monthly patch windows, changes and backup jobs with run history, machines
and tickets that open a modal), team (vacations, on-call duty and public holidays) and rooms (book by
selecting a range). All data is generated with a fixed seed, with dates counted from the current
week. Bookings stay in the server's memory for the reader's session; the app writes nothing to disk
and has no sign-in.

The source of the app is [Apps/Showcase.ps1](Apps/Showcase.ps1); copy parts of it into your own apps.
The Rooms page also needs [Apps/Read-RoomBooking.ps1](Apps/Read-RoomBooking.ps1): keep both files in one
folder and run `Showcase.ps1` from there.

Documentation: [Showcase app](https://powershell-universal-components.eize.dev/eventcalendar/demo/).
