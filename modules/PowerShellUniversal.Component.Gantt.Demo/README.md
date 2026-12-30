# PowerShellUniversal.Component.Gantt.Demo

The showcase app of [PowerShellUniversal.Component.Gantt](https://powershell-universal-components.eize.dev/gantt/)
as a module: install it and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Gantt.Demo   # installs the Gantt module too
```

App content (admin console > Apps > create, or a script):

```powershell
New-UDGanttShowcase
```

Four pages: change (a short plan in days), migration (a server migration over four months with dependencies; move, resize, edit, add and delete tasks,
and add issues from a table below it), rollout (an update in rings whose sites load when you open a ring, with a table of
devices in the panel) and roadmap (initiatives over the quarters with their details). All data is
generated, with dates counted from today or the current week. Changes stay in the server's memory for the
reader's session; the app writes nothing to disk and has no sign-in.

The source of the app is [Apps/Showcase.ps1](Apps/Showcase.ps1); copy parts of it into your own apps.
It needs the other two files of its folder; the documentation says how to copy them.

Documentation: [Showcase app](https://powershell-universal-components.eize.dev/gantt/demo/).
