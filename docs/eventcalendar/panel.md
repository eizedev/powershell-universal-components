---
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
| `New-UDEventCalendarHistory` | run history bars against a planned duration, slow and failed runs marked |

The panel shows data only, never markup or code. `-Actions` adds buttons for every event, `-OnDelete`
a Delete button. For live data or real PSU components in the panel, see
[-DetailContent](events.md#psu-components-in-the-panel). `-NoPanel` leaves the panel out.

--8<-- "examples/a-detail-panel-built-from-data.md"

## Search and export

`-Search` adds a search field over the title, the subtitle, the type and every text of the details.
`-Export` adds buttons for `Json`, `Csv`, `Xlsx` and `Ics`: they export the events the reader sees
(the visible range, with search and type filter), built in the browser. CSV follows `-Locale` for its
separator. ICS writes times in UTC and all-day events as dates, for Outlook, Google and other calendars.

Next: [Events and updates](events.md).
