---
description: "Who sees a tour and when: -AutoStart, -Version and -RepeatUntilFinished, where it is remembered, the commands for a running tour, events, Get-UDElement and security."
---

# Start, remember and control

## Start

| What starts it | How |
| --- | --- |
| the reader's first visit | `New-UDTour -AutoStart` |
| a button or another script | `Start-UDTour -Id 'welcome'`; `-Step` starts at a step's `-Name` |
| a hint or a checklist item | `-Tour 'welcome'` |

`-AutoStart` starts the tour on the page of its first step. A reader who comes for another page, such as from a link in a mail,
stays there and sees the tour once they open that page. `-AutoStartDelay` waits a moment first.

One tour runs at a time. A second one with `-AutoStart` waits until the first has ended. One that a button, a
hint or a checklist starts takes its place, and the first ends as `stopped`. A highlight and a tour end
each other in the same way.

## Who sees it again?

With `-AutoStart`, a tour starts once per browser. A tour that was closed early counts as seen.

- `-RepeatUntilFinished` brings a closed tour back on the next visit, at the step where the reader left,
  until it was finished once. Give the steps a `-Name`, so that it finds the step again when you add one before it.
- `-Version '2'` shows a changed tour to everyone once more.
- `Reset-UDTour -Id 'welcome'` forgets it for the reader on the page.

## Where it is remembered

Tours, hints and checklists remember in the browser's local storage. So each browser and device
remembers for itself, and a reader who clears the browser's data sees the tour again.

Do several people share one browser and sign in to PSU? `-StorageKey $User` keeps them apart. It becomes
part of the entry's name, so anyone who uses this browser can read it. Where that matters, give a number or
another value that says nothing by itself. An empty `-StorageKey` writes a warning and keeps nobody apart.

| Entry | Holds |
| --- | --- |
| `psu-tour\|<app>\|tour\|<id>\|<key>` | finished or closed, the step, the time and `-Version` |
| `psu-tour\|<app>\|hints\|<id>\|<key>` | the names of the hints the reader dismissed, and `-Version` |
| `psu-tour\|<app>\|checklist\|<id>\|<key>` | the names of the items that are done, whether it is open, and `-Version` |

`<app>` is the app's base address, and `<key>` is there with `-StorageKey` only. So a new `-Id` or another
address shows a tour to everyone again. An update of the module does not. While a tour changes the page, its step is in the tab's session storage.

With `-Storage None`, everything is forgotten when the page loads again, except the step of a tour that is changing the page.

## Commands

They work in the script of a component or a handler, for the reader who caused it.

| Command | What it does |
| --- | --- |
| `Start-UDTour`, `Stop-UDTour` | starts or ends a tour; ended this way, it does not count as seen |
| `Step-UDTour` | goes on, without the checks a reader passes |
| `Show-UDTourMessage` | shows a message in the current step |
| `Reset-UDTour` | forgets that the reader has seen it |
| `Show-UDHighlight`, `Hide-UDHighlight` | [highlights](hints.md#highlights) |
| `Set-UDHintGroup` | [hints](hints.md#hints) |
| `Set-UDChecklist` | [checklist](checklist.md) |

## Events

Each takes a script block, which runs in PSU with the browser's data in `$EventData`.

| Parameter | Runs | `$EventData` |
| --- | --- | --- |
| `New-UDTour -OnStart`, `-OnStep` | when the tour starts, and with each step | id, step (its `-Name`), index (from 0), count |
| `New-UDTour -OnFinish` | at the end | the same, and reason: `finished` |
| `New-UDTour -OnClose` | when it ended early | the same; reason is `close`, `escape`, `overlay`, `page` (the reader went to another page) or `stopped` (a script, another tour or a highlight) |
| `New-UDTourStep -OnEnter` | before the step shows | id, step, index, count |
| `New-UDTourStep -OnCheck` | when the reader goes on, unless the element did not come | the same, and value |
| `New-UDHighlight -OnShow`, `-OnHide` | when it shows and ends | id, element; `-OnHide` also reason |
| `New-UDHintGroup -OnOpen`, `-OnDismiss` | when a hint opens, and with its button | id, hint |
| `New-UDChecklist -OnItemComplete`, `-OnComplete` | when an item or all are done | id, item, completed, done, total |
| `New-UDChecklistItem -OnClick` | on a click | the same |

Where do readers give up? `-OnClose` knows the step:

```powershell
New-UDTour -Id 'welcome' -AutoStart -Steps {
    New-UDTourStep -Element 'machines' -Title 'Your machines' -Text 'Each row is a machine you look after.'
    New-UDTourStep -Element 'order' -Title 'A new one' -Text 'Order it here.'
} -OnClose {
    Write-Information "Tour $($EventData.id): left at step $($EventData.index + 1) of $($EventData.count)"
}
```

## Get-UDElement

`Get-UDElement -Id <id>` returns the state on the reader's page:

| Component | Keys |
| --- | --- |
| Tour | `id`, `active`, `state` (`running`, `finished`, `closed`, `stopped` or `$null`), `step`, `index`, `count` |
| Highlight | `id`, `active`, `element` |
| Hint group | `id`, `visible`, `open`, `dismissed` |
| Checklist | `id`, `open`, `completed`, `done`, `total` |

`state` is about this visit to the page, not about what the browser remembers.

## Security

- A tour is help, not a lock. A reader can end it, skip a step or change what the browser remembers.
  Check rights and values in the script that does the work, not in `-OnCheck`.
- `$EventData` and the answer of `Get-UDElement` come from the browser. Treat them like user input: check the
  type too, since `-match` on a list is true when one entry fits.
- `-OnCheck` gets what the element holds. For a form or a card that is its first field, never a password beside
  others. A form whose only field is a password sends it. So point the step at the one field you check.
- Do not build an `-Element` from data others write: without such an `-Id` on the page, a text with a
  space or one of `# . [ ] > :` is tried as a CSS selector.
- The names of items and hints stay in the browser. Without `-Name`, an item has its title there: name it when the
  title says something about a person.
- Titles and texts show as plain text, also when they come from your data.
- A checklist item opens only pages of the app and addresses with `http://` or `https://`.
- The module calls only the app's PSU server: your scripts, and the answer to `Get-UDElement`.

Next: [Themes and accessibility](themes.md), [Reference](reference.md).
