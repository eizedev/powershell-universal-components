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

In the PowerShell Gallery: [PowerShellUniversal.Component.Gantt.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDGanttShowcase
```

| Page | What it shows |
| --- | --- |
| Change | A short plan in days, only to look at: one table column, no panel. The code is a good start for a first chart. |
| Migration | A plan over four months to edit: move, resize, link, add and delete tasks. A table below it holds new issues with an estimate and no dates; **Add** puts one into the plan, and its details open the text of the issue. |
| Rollout | An update in rings. Opening a ring loads its sites. The panel of a site shows a PSU table with its devices. |
| Roadmap | The initiatives of a year over the quarters. The panel says what each one is about, with goal, budget and steps. **Show project** opens a PSU window with the rest. |

![Change page in the light theme: a change as a short plan in days, with what comes before and after it](../assets/gantt-days-light.png#only-light)
![Change page in the dark theme: a change as a short plan in days, with what comes before and after it](../assets/gantt-days-dark.png#only-dark)

![Migration page in the light theme: a server migration over four months, with phases, dependencies, owners and progress](../assets/gantt-plan-light.png#only-light)
![Migration page in the dark theme: a server migration over four months, with phases, dependencies, owners and progress](../assets/gantt-plan-dark.png#only-dark)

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
To use it as a start, copy the three files of
[its folder](https://github.com/eizedev/powershell-universal-components/tree/HEAD/modules/PowerShellUniversal.Component.Gantt.Demo/Apps)
into one folder: `Edit-MigrationPlan.ps1` checks and stores the changes, `Show-DemoText.ps1` holds the longer
texts. The app's content is then
`& '<folder>/Showcase.ps1'`.
