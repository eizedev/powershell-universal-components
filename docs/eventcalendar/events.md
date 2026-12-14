---
description: "Events of New-UDEventCalendar: clicks, moving, resizing and creating events, actions, Get-UDElement, events loaded per range, new data from PowerShell, PSU components in the panel, security."
---

# Events and updates

Each event parameter takes a script block that runs in PSU with the browser's data in `$EventData`.
Dates in `$EventData` are wall-clock text of the calendar's time zone (`2026-12-14T22:00:00`), with
`timeZone` naming it (`local` is the reader's). An all-day event's `end` is the day after its last day.

| Parameter | Runs | `$EventData` |
| --- | --- | --- |
| `-OnEventClick` | on a click on an event | id, title, start, end, allDay, resourceIds, type, timeZone |
| `-OnChange` | after a reader moved or resized an event; switches both on | the event's new values, kind (`move` or `resize`), oldStart, oldEnd; after a move to another row resourceId and oldResourceId |
| `-OnCreate` | after a reader selected a range; switches selecting on | start, end, allDay, resourceId, timeZone |
| `-OnDelete` | after Delete in the panel removed the event from the view | the event |
| `-OnAction` | on an action link (`New-UDEventCalendarLink -Action`) or an `-Actions` button | action (its name), event, timeZone |

## Editing reports, the script saves

Moving, resizing, creating and deleting are switched on by their handler and only report what the
reader did. The calendar shows the change at once; saving it is the script's job.

--8<-- "examples/moving-resizing-and-creating.md"

To undo a change the script refuses, or to show the event it created, it sends the stored state back:

```powershell
-OnChange {
    if (-not (Move-Booking -Id $EventData.id -Start $EventData.start -End $EventData.end -Room $EventData.resourceId)) {
        Show-UDToast -Message 'The room is taken.'
        Set-UDEventCalendarData -Id 'rooms' -Events (Get-Booking | ConvertTo-UDEventCalendarData -Resource Room)
    }
}
```

## The reader's state: Get-UDElement

`Get-UDElement -Id <id>` returns `view` (EventCalendar's view name), `start` and `end` (the visible
range), `selected` (the selected event, or `$null`), `search` (the search text), `hiddenTypes`
(the types switched off), `enlarged`, `panelCollapsed` and `panelShare` (the panel's share of the
width in percent while it stands beside the calendar, else `$null`). PSU mounts a component again
when the app's theme switches and when a modal opens; the calendar keeps its view, date, selection,
search, type filter, Enlarge, the collapsed panel, the divider's place and the rows `Set-UDEventCalendarData` sent across that.

## New data from PowerShell

`Set-UDEventCalendarData -Id <id> -Events $events` replaces the events, `-Resources` the rows of the
timeline; the reader's view, date and selection stay. With `-LoadEvents` the calendar asks PowerShell
for the events of the visible range on every navigation, with `start`, `end` and `timeZone` in
`$EventData`; `Set-UDEventCalendarData -Reload` asks again. Give `-Types` with it: the calendar knows
the types only from there.

```powershell
New-UDEventCalendar -Id 'jobs' -Resources $servers -View ResourceTimelineWeek -Types 'Succeeded', 'Failed' -LoadEvents {
    Get-JobRun -From $EventData.start -To $EventData.end | ConvertTo-UDEventCalendarData -Title Job -Resource Server -Type State
}
New-UDButton -Text 'Refresh' -OnClick { Set-UDEventCalendarData -Id 'jobs' -Reload }
```

## PSU components in the panel

`-DetailContent` returns PSU components (`New-UDTable`, `New-UDButton`, live data) that the panel shows
under the details of the selected event. It runs on each selection, with the event in `$EventData`:

```powershell
New-UDEventCalendar -Events $events -Resources $rings -DetailContent {
    $window = $EventData.id    # the button's own $EventData is the click, not the event
    New-UDTable -Id "vms-$window" -Data (Get-PatchStatus -Window $window)
    New-UDButton -Text 'Open log' -OnClick { Show-UDModal -Content { New-UDTypography -Text (Get-PatchLog $window) } }
}
```

The declarative blocks of `-Details` need no round trip to the server and are searched and exported;
`-DetailContent` is for what they cannot show.

When the script of `-LoadEvents` or `-DetailContent` fails, its error goes to the app's log. The
calendar then says "The events could not be loaded." over the grid, or the panel says "The details
could not be loaded." (the labels `loadFailed` and `detailFailed`).

## Security

- Every event goes to the browser with all its details, also those a reader never opens: leave out
  what readers must not see.
- The panel writes every value as text. Links open only app paths, `http(s)` and `mailto`;
  `New-UDEventCalendarLink` refuses anything else.
- `$EventData` comes from the browser: treat it like user input, and check in the script that the
  reader may change the event before saving. `action` can be any text, not only the actions you
  declared: compare it with them. Pass `start` and `end` of `-LoadEvents` to a query as parameters.
- Exports are built in the browser from the events the reader sees; nothing goes to the server.

Next: [Themes and layout](themes.md), [Reference](reference.md).
