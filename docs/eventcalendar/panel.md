---
hide:
  - toc
description: "The detail panel of New-UDEventCalendar: fields, lists, links, tables and run history from data, actions, search, and export to JSON, CSV, XLSX and ICS."
---

# Detail panel and export

A click on an event opens the panel beside the calendar, or below it in a narrow container. It shows
the type, title, time, subtitle and the event's details. `-Details` of `ConvertTo-UDEventCalendarData`
returns a dictionary per row; each key is a label, each value one block:

| Value | Shows as |
| --- | --- |
| text, a number, a date | a field (up to 80 characters) or a paragraph |
| several values | a numbered list |
| `New-UDEventCalendarLink` (one or more) | links: app paths open in the app, `http(s)` in a new tab, `-Action` calls `-OnAction` |
| `New-UDEventCalendarTable` | a small table of a few rows |
| `New-UDEventCalendarHistory` | run history: one bar per run against the planned line, with a legend and a tip per bar |

The panel shows data only, never markup or code: a hashtable, a script block or an object without text of its
own is left out with a warning, and so is text under the same key as links (give it a key of its own). `-Actions` adds buttons for every event, `-OnDelete`
a Delete button. An action's label can name an icon: `@{ open = @{ text = 'Open in a modal'; icon = 'open' } }`.
The names: `open`, `download`, `search`, `x`, `trash`, `month`, `week`, `timeline`, `list`, `today`,
`panel`, `enlarge`, `fullScreen`. For live data or real PSU components in the panel, see
[-DetailContent](events.md#psu-components-in-the-panel). `-NoPanel` leaves the panel out.

--8<-- "examples/a-detail-panel-built-from-data.md"

The run history answers how long the last runs took against the plan, and which failed. Name its
block after that question: the name is the chart's title. Over the bars it shows the average and the
plan, and a legend for the states (ok, over plan, failed). A run over `-Planned` times `-SlowFactor` is
over plan. Each state has a fill of its own, so it does not rest on colour alone. Hovering or focusing
a bar shows its date, value and state. The bars are one Tab stop, on the newest run; the arrow keys,
Home and End move between them. The dates thin out to what fits, and the chart takes
the panel's width, the whole width when the panel sits below the calendar. A history keeps its last
100 runs, so a long one does not grow the page; a history without runs (a job that never ran) is left
out. A run whose value is not a number of 0 or more is left out with a warning; pass numbers, not
text, as `'12,5'` reads as 125.

The divider between calendar and panel moves with the mouse or, focused, with the arrow keys in steps
of 2 %. Home gives the panel its least width, End its most.

The button in the panel's head collapses the panel to a narrow strip, and the calendar takes the
width. A click on an event, or Enter, opens it again with that event, and the divider goes back where
it was ([Themes and layout](themes.md#layout)).

## Search and export

`-Search` adds a search field over the title, the subtitle, the type and every text of the details.
When the search or the type filter hides every event of the shown period, a line over the calendar
says so with their count (label `noMatch`); screen readers announce it.
`-Export` adds an Export menu with `Json`, `Csv`, `Xlsx` and `Ics`, each with a hint what it is for.
They export the events the reader sees
(the visible range, with search and type filter), built in the browser. Each file holds the ids and
details of all these events, also those scrolled out of sight:

- JSON keeps the structure: subtitle, resource ids and titles, and the detail blocks as they are.
- CSV and XLSX have one row per event with the detail texts in one column. CSV follows `-Locale` for its separator.
- ICS writes times in UTC and all-day events as dates, for Outlook, Google and other calendars.

Next: [Events and updates](events.md).
