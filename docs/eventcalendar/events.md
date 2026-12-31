---
description: "Events of New-UDEventCalendar: clicks, moving, resizing and creating events, actions, Get-UDElement, events loaded per range, new data from PowerShell, PSU components in the panel, security."
---

# Events and updates

Each event parameter takes a script block. It runs in PSU, with the browser's data in `$EventData`.

- Dates in `$EventData` are wall-clock text in the calendar's time zone, such as `2026-12-14T22:00:00`.
  `timeZone` names that zone; `local` is the reader's.
- An all-day event's `end` is the day after its last day.

| Parameter | Runs | `$EventData` |
| --- | --- | --- |
| `-OnEventClick` | on a click on an event | id, title, start, end, allDay, resourceIds, type, timeZone |
| `-OnChange` | after a reader moved or resized an event; switches both on | the event's new values, kind (`move` or `resize`), oldStart, oldEnd; after a move to another row resourceId and oldResourceId |
| `-OnCreate` | after a reader selected a range; switches selecting on | start, end, allDay, resourceId, timeZone |
| `-OnDelete` | after Delete in the panel removed the event from the view | the event |
| `-OnAction` | on an action link (`New-UDEventCalendarLink -Action`) or an `-Actions` button | action (its name), event, timeZone |

## Editing reports, the script saves

Each kind of editing is on when you give its handler: `-OnChange` for moving and resizing,
`-OnCreate` for selecting a free range, `-OnDelete` for the Delete button in the detail panel. The calendar shows the
change at once and reports it to the handler. Saving it is your script's job.

On a touch screen a reader holds an event to move it, or to resize it with the handle at its end. The
event stays held until the reader touches something else; until then a swipe that starts on it moves
it. The panel shows the event that was held, also after moving or resizing it. A pen works like a
finger.

When your script refuses a change, the calendar has to go back to what is saved:

- **Delete:** let the `-OnDelete` script [fail](#when-a-script-fails) with `throw`. The event comes
  back to its place, and a line over the calendar says that it could not be deleted.
- **Move or resize:** send the stored state with `Set-UDEventCalendarData`. `throw` in `-OnChange`
  does not undo the change. A calendar with `-LoadEvents` takes `-Reload` instead of `-Events`.
- **Create:** do nothing, because the calendar added nothing. To show an event your script saved, send
  the stored state in the same way.

This script saves a change. When the reader may not make it or the room is taken, it sends the stored
state back:

```powershell
-OnChange {
    # resourceId comes only with a move to another row
    $room = if ($EventData.resourceId) { $EventData.resourceId } else { (Get-Booking -Id $EventData.id).Room }
    $saved = (Test-BookingAccess -Id $EventData.id -Room $room) -and    # your own check, see Security
        (Move-Booking -Id $EventData.id -Start $EventData.start -End $EventData.end -Room $room)
    if (-not $saved) {
        Show-UDToast -Message 'The booking was not changed.'
        Set-UDEventCalendarData -Id 'rooms' -Events (Get-Booking | ConvertTo-UDEventCalendarData -Resource Room)
    }
}
```

### Which room is free when today?

--8<-- "examples/which-room-is-free-when-today.md"

## The reader's state: Get-UDElement

`Get-UDElement -Id <id>` returns what the reader sees:

| Key | Value |
| --- | --- |
| `view` | EventCalendar's view name |
| `start`, `end` | the visible range |
| `selected` | the selected event, or `$null` |
| `search` | the search text |
| `hiddenTypes` | the types switched off |
| `enlarged`, `panelCollapsed` | whether Enlarge is on and the panel collapsed |
| `panelShare` | the panel's share of the width in percent while it stands beside the calendar, else `$null` |

PSU mounts a component again when the app's theme switches and when a modal opens. The calendar keeps
the reader's state across that: view, date, selection, search, type filter, Enlarge, the collapsed
panel, the divider's place and the rows `Set-UDEventCalendarData` sent.

## New data from PowerShell

`Set-UDEventCalendarData -Id <id> -Events $events` replaces the events. `-Resources` replaces the rows
of the timeline. The reader's view, date and selection stay.

`-LoadEvents` loads events per range. On every navigation the calendar asks PowerShell for the events
of the visible range, with `start`, `end` and `timeZone` in `$EventData`.
`Set-UDEventCalendarData -Reload` asks again. Give `-Types` with it, because the calendar knows the
types only from there.

```powershell
New-UDEventCalendar -Id 'jobs' -Resources $servers -View ResourceTimelineWeek -Types 'Succeeded', 'Failed' -LoadEvents {
    Get-JobRun -From $EventData.start -To $EventData.end | ConvertTo-UDEventCalendarData -Title Job -Resource Server -Type State
}
New-UDButton -Text 'Refresh' -OnClick { Set-UDEventCalendarData -Id 'jobs' -Reload }
```

## PSU components in the panel

`-DetailContent` returns PSU components, such as `New-UDTable`, `New-UDButton` or live data. The panel
shows them under the details of the selected event. The script block runs on each selection, with
the event in `$EventData`:

```powershell
New-UDEventCalendar -Events $events -Resources $rings -DetailContent {
    $window = $EventData.id    # the button's own $EventData is the click, not the event
    if (-not (Test-WindowAccess -Window $window)) { return }    # your own check, see Security
    New-UDTable -Id "vms-$window" -Data (Get-PatchStatus -Window $window)
    New-UDButton -Text 'Open log' -OnClick { Show-UDModal -Content { New-UDTypography -Text (Get-PatchLog $window) } }
}
```

Prefer `-Details` where it is enough. Its blocks need no round trip to the server, and search and
export include them. Use `-DetailContent` for what they cannot show.

## When a script fails

The script of `-LoadEvents`, `-DetailContent` or `-OnDelete` fails when it throws, or when a command
stops it with `-ErrorAction Stop`. `Write-Error` alone does not count. The calendar then shows a message of
its own:

- over the grid: "The events could not be loaded." (label `loadFailed`);
- over the grid after Delete: `"Ops meeting" could not be deleted.` (label `deleteFailed`, where
  `{title}` stands for the event's title). It goes away when the reader clicks, closes or deletes an
  event, or when `Set-UDEventCalendarData` sends new ones or runs with `-Reload`;
- in the panel: "The details could not be loaded." (label `detailFailed`).

PowerShell Universal also shows the text of an error to the reader, in a red message. This holds for every
handler on this page, and for `Write-Error` and commands that only report an error too. The text can name
servers or accounts. Stop at every error, write it to the log and throw a fixed text that is meant for the
reader:

```powershell
-LoadEvents {
    # without Stop, catch misses errors a command only reports; a function from a module needs -ErrorAction
    $ErrorActionPreference = 'Stop'
    try {
        $runs = Get-JobRun -From $EventData.start -To $EventData.end -ErrorAction Stop
        $runs | ConvertTo-UDEventCalendarData -Title Job -Resource Server -Type State
    } catch {
        Write-PSULog -Feature App -Level Error -Message "Job runs: $_"
        throw 'The job list is not available right now.'
    }
}
```

`New-PSUApp -DisableErrorToast` turns the red messages off for the whole app.

## Security

- Every event goes to the browser with all its details, also those a reader never opens. Leave out
  what readers must not see. `ConvertTo-UDEventCalendarData` sends the columns its
  parameters name and what `-Details` returns. A parameter you leave out takes the column with its own
  name, such as `Subtitle`. Rows that `-LoadEvents` returns without it go to the browser with every
  property.
- The panel writes every value as text. Links open only app paths, `http(s)` and `mailto`.
  Any other link shows its text only, and `ConvertTo-UDEventCalendarData` warns.
- Readers see the text of errors, unless your script [replaces it](#when-a-script-fails).
- `$EventData` comes from the browser. Treat it like user input:
  - the reader chooses every value in it, ids included. Check that they may see the event before
    `-OnEventClick`, `-OnAction` or `-DetailContent` shows more of it;
  - check that they may change the event before you save it;
  - `action` can be any text, not only the actions you declared, so compare it with them;
  - pass `start` and `end` of `-LoadEvents` to a query as parameters.
- The browser builds exports from the events the reader sees. Nothing goes to the server.
- CSV export guards text that a spreadsheet would run as a formula ([CSV export](../security.md#csv-export)).

Next: [Themes and layout](themes.md), [Reference](reference.md).
