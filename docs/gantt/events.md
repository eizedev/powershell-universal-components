---
description: "Editing with New-UDGantt: moving, resizing, adding, deleting and linking tasks, saving in PowerShell, what happens when a script fails, keys, new data, Get-UDElement and security."
---

# Editing and events

A chart is read only until you give it a handler. Each handler switches on what it saves:

| Parameter | Switches on | `$EventData` |
| --- | --- | --- |
| `-OnChange` | moving, resizing, progress, order, cut and paste, the form | the task with its new values, `change` (`move`, `resize`, `progress`, `order` or `edit`), `index`, `old` and `changes` |
| `-OnCreate` | adding and copying | title, start, end, kind, type, parent, `target` and `place`, `copyOf`, `notLoaded` |
| `-OnDelete` | deleting | the task, `children` (ids of the tasks deleted with it), `notLoaded` and `changes` |
| `-OnLinkChange` | drawing, changing and deleting dependencies | `change` (`add`, `update` or `delete`), id, source, target, type |

Two more report without changing anything: `-OnTaskClick` gets the clicked task, `-OnAction` an action
([Detail panel](panel.md)).

A task in `$EventData` has id, title, start, end, progress, kind, type and parent.

- `end` is the last day. A milestone has the `end` `$null`, and a phase without a progress of its own has the
  `progress` `$null`. A task without a type or parent has `$null` there too.
- A whole day is the text `2026-12-14`. A time of day arrives as a `[datetime]`: PowerShell Universal
  converts such texts. `[datetime]$EventData.start` works for both.
- `notLoaded` is in the events for deleting and adding a task. It names phases whose tasks the chart does not
  know ([Phases that load on demand](data.md#phases-that-load-on-demand)).

## Save a change

One change can touch several tasks: moving a phase moves its tasks, and a longer task makes its phase
longer. `changes` holds all of them, so save that list:

```powershell
New-UDGantt -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData) -OnChange {
    $ErrorActionPreference = 'Stop'    # see When a script fails
    foreach ($task in $EventData.changes) {
        if (-not (Test-StepAccess -Id $task.id)) { throw 'No access' }    # your own check, see Security
    }
    foreach ($task in $EventData.changes) {
        $end = $task.end ? [datetime]$task.end : $null    # a milestone has none
        Set-Step -Id $task.id -Title $task.title -Start ([datetime]$task.start) -End $end -Progress $task.progress -Parent $task.parent
    }
}
```

- `index` is the place of a task among those with the same parent, in the order you sent the tasks. A sorted
  table does not change it. Save it when `change` is `order`.
- While a column sorts the table, readers cannot change the order, and the chart says why.
- There is no undo. After a saved move, a line under the chart names the new and the old dates and how many
  tasks moved along.
- With a finger, a hold moves only the bar of the selected task.
- When a reader empties the progress of a phase, the chart works it out from the tasks again.
- When several people edit the same plan, compare `old` with what is stored, and refuse the change when
  they differ.

### What if the hardware comes a week later?

--8<-- "examples/what-if-the-hardware-comes-a-week-later.md"

## Add a task

**Add task** opens a form. When the reader saves it, your script gets the values and stores the task under an id of
its own. The chart shows the task once you send the tasks back:

```powershell
-OnCreate {
    $ErrorActionPreference = 'Stop'
    Add-Step -Title $EventData.title -Start $EventData.start -End $EventData.end -Parent $EventData.parent -Kind $EventData.kind -Type $EventData.type
    Set-UDGanttData -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData)
}
```

The chart then selects the new task. `target` and `place` (`before`, `after` or `child`) say where the
reader wanted it. `copyOf` holds the id of a copied task; the tasks below it, and the dependencies between them, are
yours to copy. When the script sends no tasks back, the chart says that the task is saved but not in it yet.

## Delete a task

The chart asks first and says how many tasks and dependencies go with it. `-NoDeleteQuestion` switches
the question off.

## Draw a dependency

With `-OnLinkChange`, each bar has a point at both ends. Drag from a point to another bar, or click a point
and then one of the other task. With a finger, tap the bar first. The end of a bar to the start of the next one
is "finish to start". A drop on the bar itself counts as its start.

A click on the line selects the dependency instead of a task. The panel then names it and has a button to
delete it; Delete does the same. The form of a task lists what it depends on, for readers without a mouse.

Store a dependency by `source`, `target` and `type`. One you send without an `Id` gets an id made of these
three: `cluster>failover>FinishToStart`.

## One change at a time

The chart shows a change at once and calls your script. Until the script has ended, the reader cannot make
the next change. After a short moment the chart says that it saves. Scrolling, search and export go on.

- Keep the scripts short. Start slow work, such as a mail or a report, as a job with
  `Invoke-PSUScript`, and return.
- Tasks that arrive while a change is saved, such as from `Set-UDGanttData`, show when the script has
  ended. The chart shows what you sent last. So store the change first and read the tasks after that:
  tasks read before would hide the change.
- After ten seconds the chart says that saving takes longer than usual. It does not end the script. When no
  answer comes, because the connection broke, the chart keeps saying so until the reader loads the page again.
- The browser asks before the reader closes the tab while a change is saved.

## When a script fails

The chart goes back to the plan before the change, and a line under it says so. A form stays open with what
the reader typed. When the browser reports that the call failed, nobody knows whether the script ran: the
chart goes back and says that too, and a chart with `-LoadTasks` loads its tasks again.

A script fails when it throws. Most commands only write an error and go on, and PSU does not report that as
a failure. The change would look saved. So start each script with `$ErrorActionPreference = 'Stop'`.

PowerShell Universal shows the text of the error to the reader in a red message. Throw a text that is meant
for them, and catch errors whose text could tell too much, such as one from a database:

```powershell
-OnChange {
    $ErrorActionPreference = 'Stop'
    if (Test-ChangeFreeze -Date $EventData.start) { throw 'No changes during the change freeze.' }
    try { Save-Step -Changes $EventData.changes }
    catch { throw 'The change could not be stored.' }
    Show-UDToast -Message 'Saved.'    # the chart itself says nothing after a successful save
}
```

While the chart's own form is open, a message of PowerShell Universal lies behind its shade. The form has a line
of its own about the failure.

## Form, menu and keys

A double-click on a task, or **Edit** in the panel, opens the form. It holds the title, dates, progress,
type, parent, dependencies and how the task is shown (its kind). `-NoEditor` leaves it out. A right-click opens a menu
(`-NoContextMenu` leaves it out). Without a mouse, **Add task** adds a task below the selected one, and the keys
put it where it belongs.

![The Gantt chart in the light theme: the form of a task over the plan, with dates, progress, type and the tasks it depends on](../assets/gantt-form-light.png#only-light)
![The Gantt chart in the dark theme: the form of a task over the plan, with dates, progress, type and the tasks it depends on](../assets/gantt-form-dark.png#only-dark)

| Key | Does |
| --- | --- |
| Up, Down | select the task above or below |
| Right, Left | open or close a phase |
| Enter | what a click does |
| Alt + Shift + Up, Down | move the task among its siblings |
| Alt + Shift + Right, Left | put the task a level deeper or higher |
| Ctrl + C, X, V (Cmd on a Mac) | copy, cut, paste |
| Delete, Backspace | ask to delete the selected tasks or the selected dependency |
| Escape | close the form, the menu, or an enlarged chart |

## New data from PowerShell

`Set-UDGanttData -Id <id> -Tasks $tasks` replaces the tasks, `-Links` the dependencies and `-Markers` the
marked dates. The reader's view, scale, search, selection and opened phases stay. An open phase whose tasks
load on demand loads them again.

A chart with `-LoadTasks` takes `-Reload` instead and asks its script again:

```powershell
New-UDGantt -Id 'plan' -LoadTasks { Get-Step | ConvertTo-UDGanttData }
New-UDButton -Text 'Refresh' -OnClick { Set-UDGanttData -Id 'plan' -Reload }
```

## The reader's state: Get-UDElement

`Get-UDElement -Id <id>` returns what the reader sees:

| Key | Value |
| --- | --- |
| `view` | `plan` or `roadmap` |
| `scale` | `year`, `quarter`, `month`, `week`, `day` or `hour` |
| `selected` | the selected task, or `$null` |
| `search` | the search text |
| `hiddenTypes` | the types switched off |
| `enlarged`, `panelCollapsed` | whether Enlarge is on and the panel collapsed |

PSU mounts a component again when the app's theme switches and when a modal opens. The chart keeps the
reader's state across that, also an open form and a change that is being saved.

## Security

- Every task goes to the browser with its details and the columns of `-Fields`, also those a reader never
  opens. Leave out what readers must not see. A mapping you leave out takes the column of the same name.
  Rows that `-LoadTasks` or `-LoadChildren` returns without `ConvertTo-UDGanttData` go to the browser with
  every property.
- The panel writes every value as text. Links open only app paths, `http(s)` and `mailto`.
- `$EventData` comes from the browser. Treat it like user input. The reader chooses every value in it, ids
  included:
  - check that they may change every task in `changes`, the new `parent` and both ends of a dependency;
  - check that they may see a task before `-OnTaskClick`, `-OnAction`, `-DetailContent` or `-LoadChildren`
    shows more of it;
  - `action` can be any text, so compare it with the actions you declared;
  - pass values to a query as parameters.
- The browser builds exports. Nothing goes to the server. CSV export guards text that a spreadsheet would
  run as a formula ([CSV export](../security.md#csv-export)).

Next: [Export](export.md).
