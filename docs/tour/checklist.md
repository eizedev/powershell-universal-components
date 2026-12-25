---
description: "New-UDChecklist: first steps in a corner of a PSU app that tick themselves off when a tour is finished, a page was opened or a script says so."
---

# Checklist

A checklist keeps a reader's first steps at hand. It opens from a button in a corner of the page and
remembers what is done. In the [showcase app](demo.md), the first of three steps is done:

![The page Machines in the light theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-light.png#only-light)
![The page Machines in the dark theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-dark.png#only-dark)

## What does a new colleague do first?

--8<-- "examples/what-does-a-new-colleague-do-first.md"

Put the checklist on every page where it should show, as a [tour over several pages](steps.md#several-pages).

## When is an item done?

| The item has | A click | It is done |
| --- | --- | --- |
| `-Tour` | starts the tour | when the tour is finished: from here, from a button, on another page or on an earlier visit |
| `-Href` | opens the page, or a web address in a new tab | with the click |
| `-OnClick` | runs the script | with the click |
| `-NoAutoComplete` beside one of these | does the same | when a script says so |
| `-AllowManual` | on the circle | with that click; another one takes the tick away |
| `-Completed` | | from the start |

For `-Tour`, the tour and the checklist need the same `-Storage` and `-StorageKey`. A tour finished before the
reader took its tick away, or before `Set-UDChecklist -Reset` or a new `-Version`, does not count again.

When only your script knows that the work is done, it sets the tick:

```powershell
New-UDChecklist -Id 'firstSteps' -Items {
    New-UDChecklistItem -Name 'order' -Title 'Order your first machine' -Href '/orders' -NoAutoComplete
}
New-UDButton -Text 'Order' -OnClick {
    Send-Order
    Set-UDChecklist -Id 'firstSteps' -Complete 'order'
}
```

`-Uncomplete` takes the tick away again. The command reaches a checklist on the reader's current page. What your
data already knows goes into `-Completed:$isDone` when the page or its `New-UDDynamic` is built.

## The list and its button

- `-Position` chooses the corner, `-OffsetX` and `-OffsetY` the distance to it.
- `-Open` opens the list on the first visit. After that it is as the reader left it.
- `-LauncherText`, `-CompleteTitle`, `-CompleteText` and `-CompleteLauncherText` set the texts.
- `-HideWhenComplete` takes all of it away once everything is done. `Set-UDChecklist -Reset` brings it back.
- The button floats over the page. Leave some space at the end of a long page, such as `padding-bottom: 96px`,
  so it covers nothing there.
- `-NoLauncher` leaves the button out. A button of your own opens the list with `Set-UDChecklist -Open`.

The list steps aside while a tour runs.

Next: [Start, remember and control](events.md).
