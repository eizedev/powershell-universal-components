---
title: Gantt showcase app
description: "PowerShellUniversal.Component.Gantt.Demo - the showcase app of the Gantt module: a change in days, a server migration to edit, an update in rings and a roadmap, with generated data."
---

# Gantt showcase app

`PowerShellUniversal.Component.Gantt.Demo` is the showcase app of the [Gantt module](index.md) as a module.
Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Gantt.Demo   # installs the Gantt module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Gantt.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDGanttShowcase
```

| Page | What it shows |
| --- | --- |
| Change | A short plan in days, only to look at: one table column, no panel. The code is a good start for a first chart. |
| Migration | A plan over four months to edit: move, resize, link, add and delete tasks. A table below it holds new issues with an estimate and no dates; **Add** puts one into the plan. |
| Rollout | An update in rings. Opening a ring loads its sites. The panel of a site shows a PSU table with its devices. |
| Roadmap | The initiatives of a year over the quarters, with goal, budget and steps in the panel. |

![Rollout page in the light theme: an update in four rings, with the devices of a site as a table in the panel](../assets/gantt-showcase-rollout-light.png#only-light)
![Rollout page in the dark theme: an update in four rings, with the devices of a site as a table in the panel](../assets/gantt-showcase-rollout-dark.png#only-dark)

![Roadmap page in the light theme: the initiatives of a year over the quarters, with goal, budget and steps of the selected one in the panel](../assets/gantt-roadmap-light.png#only-light)
![Roadmap page in the dark theme: the initiatives of a year over the quarters, with goal, budget and steps of the selected one in the panel](../assets/gantt-roadmap-dark.png#only-dark)

- All data is generated, with dates counted from today or the current week.
- Changes stay in the server's memory for the reader's session (`$Session`) and end with it. The app writes
  nothing to disk and has no sign-in.

[Work with a plan](readers.md) says how to change the Migration page's plan.
How the pages work: [Editing and events](events.md) for the migration, [Large plans](data.md#large-plans)
for the rollout, and [The roadmap](data.md#the-roadmap).

The source is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Gantt.Demo/Apps/Showcase.ps1).
To use it as a start, copy it with
[Edit-MigrationPlan.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Gantt.Demo/Apps/Edit-MigrationPlan.ps1),
which checks and stores the changes, into one folder. The app's content is then
`& '<folder>/Showcase.ps1'`.
