---
hide:
  - toc
description: "The detail panel of New-UDGantt: fields, lists, links, tables and buttons from data, actions, PSU components in the panel, and the search."
---

# Detail panel

A click on a task shows it in the panel beside the chart, or below it in a narrow container. It shows the
task's type, title, dates, length and progress, what it depends on and what needs it. A click on one of
those goes to that task. Your own details follow.

The button in the panel's head collapses it to a narrow strip. It stays so while the reader works in the chart,
until the same button opens it. Messages stand below the rows, so they are seen then too.

`-PanelCollapsed` starts with the collapsed panel, which leaves more room for the chart. A click on a task then
shows no details until the reader opens the panel. Tell readers above the chart that the button "Show details" does it.

They come from `-Details` of `ConvertTo-UDGanttData`. It returns a dictionary per row. Each key is a
label, and each value becomes one block:

| Value | Shows as |
| --- | --- |
| text, a number, a date | a text; a date as `2027-02-01`, with a time of day as `2027-02-01 14:30` |
| several values | a list |
| `@{ text = 'CHG41'; url = '/changes/41' }` (one or more) | links: app paths, `http(s)` and `mailto` |
| `@{ text = 'Restart'; action = 'restart' }` | a button that calls `-OnAction` |
| objects or a DataTable | a small table |

The panel shows data only, never markup or code. A script block, or a hashtable without `url` or `action`,
is left out with a warning. A link with another kind of address shows as text, also with a warning.

`-Actions` adds buttons for every task. A label can carry an icon:
`@{ open = @{ text = 'Open ticket'; icon = 'open' } }`. Others are, for example, `check`, `edit`, `eye`, `list`, `search`,
`tools`, `trash` and `warning`. `-OnAction` gets the name in `action` and the task
in `task`.

## Which ring gets the update when?

--8<-- "examples/which-ring-gets-the-update-when.md"

## PSU components in the panel

`-DetailContent` returns PSU components, such as `New-UDTable` or `New-UDButton`. The panel shows them
under the details. The script block runs on each selection, with the task in `$EventData`:

```powershell
New-UDGantt -Tasks $tasks -DetailContent {
    $ErrorActionPreference = 'Stop'
    $step = $EventData.id    # a button's own $EventData is the click, not the task
    if (-not (Test-StepAccess -Id $step)) { return }    # your own check, see Security
    New-UDTable -Id "devices-$step" -Data @(Get-StepDevice -Id $step)
}
```

Prefer `-Details` where it is enough: it needs no round trip to the server, and search and export include
it.

`-NoPanel` leaves the panel out, for a chart that only reports clicks with `-OnTaskClick`.

## Search

`-Search` adds a search field. It looks in the title, the type, the columns of `-Fields` and the details.
Matching tasks stay, with the phases above them. When nothing matches, a line says so.

Next: [Editing and events](events.md).
