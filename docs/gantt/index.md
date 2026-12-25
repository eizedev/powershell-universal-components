---
title: Gantt charts
hide:
  - toc
description: "New-UDGantt - a Gantt chart and roadmap in PSU apps: tasks with dependencies and milestones, a table beside the chart, a detail panel, search, export and editing, fed from SQL, REST and PowerShell objects."
---

# Gantt charts

`New-UDGantt` puts [SVAR React Gantt](https://github.com/svar-widgets/react-gantt) into PSU apps. It
shows the same tasks in two views:

- the **plan**: a table beside a time scale, with phases, dependencies, milestones and progress;
- the **roadmap**: the top level, or more levels, with wide bars over months and quarters.

A click on a task opens a detail panel. It shows the fields, links and tables you give it. Readers
search, switch task types off and export the plan as XLSX, CSV or JSON.

When you give the chart a handler, readers change the plan: they drag bars, draw dependencies, and
add, edit and delete tasks. The chart reports each change to PowerShell, and your script saves it.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Gantt
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Gantt](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Gantt).

[Try it live](../try.md#gantt){ .md-button }

## What has to happen before the new cluster goes live?

--8<-- "examples/what-has-to-happen-before-the-new-cluster-goes-live.md"

The same plan from SQL:

```powershell
$tasks = Invoke-Sqlcmd -Query 'SELECT * FROM ProjectSteps' |
    ConvertTo-UDGanttData -Id StepId -Title Name -Start Begins -End Ends -Parent PhaseId -DependsOn After -Progress Done -Type Area
New-UDGantt -Tasks $tasks -Search -TypeFilter -Export Xlsx, Json
```

## Where to read on

| Page | What it covers |
| --- | --- |
| [Work with a plan](readers.md) | for readers: move, resize, link, add, find, keys |
| [Data and views](data.md) | rows from SQL, REST and PowerShell, dates, phases and milestones, dependencies, columns, scales, the roadmap |
| [Detail panel](panel.md) | the blocks of `-Details`, actions, PSU components in the panel, search |
| [Editing and events](events.md) | moving, adding, deleting, saving, security |
| [Tasks from other tools](sources.md) | a table with a button per ticket, an endpoint for webhooks |
| [Export](export.md) | XLSX, CSV and the JSON with its schema |
| [Themes and layout](themes.md) | the `--psu-gantt-*` properties, height, narrow containers, texts |
| [Showcase app](demo.md) | a change in days, a migration to edit, a rollout and a roadmap |
| [Commands and parameters](reference.md) | every parameter, from the help |
