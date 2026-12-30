---
hide:
  - toc
description: "The detail panel of New-UDEventCalendar: fields, lists, links, tables and run history from data, actions, search, and export to JSON, CSV, XLSX and ICS."
---

# Detail panel and export

A click on an event opens the panel. It sits beside the calendar, or below it in a narrow container.
It shows the event's type, title, time and subtitle, then its details.

The details come from `-Details` of `ConvertTo-UDEventCalendarData`. It returns a dictionary per row.
Each key is a label, and each value becomes one block:

| Value | Shows as |
| --- | --- |
| text, a number, a date | a field (up to 80 characters) or a paragraph |
| several values | a numbered list |
| `New-UDEventCalendarLink` (one or more) | links: app paths open in the app, `http(s)` in a new tab, `-Action` calls `-OnAction` |
| `New-UDEventCalendarTable` | a small table of a few rows |
| `New-UDEventCalendarHistory` | run history: a bar chart of the last runs against the planned time |

The panel shows data only, never markup or code. It leaves out with a warning:

- a hashtable, a script block, or an object without text of its own;
- text under the same key as links. Give the text a key of its own.

A link with an address the panel does not open shows its text without a link, also with a warning.

Buttons in the panel:

- `-Actions` adds buttons for every event. An action's label can name an icon:
  `@{ open = @{ text = 'Open in a modal'; icon = 'open' } }`. The icon names are `open`, `download`,
  `search`, `x`, `trash`, `month`, `week`, `timeline`, `list`, `today`, `panel`, `enlarge` and
  `fullScreen`.
- `-OnDelete` adds a Delete button.

For live data or real PSU components in the panel, use
[-DetailContent](events.md#psu-components-in-the-panel). `-NoPanel` leaves the panel out. Readers
change the panel's width or collapse it ([Themes and layout](themes.md#layout)).

## What does a backup job cover, and how long did its last runs take?

--8<-- "examples/what-does-a-backup-job-cover-and-how-long-did-its-last-runs-take.md"

The run history shows how long the last runs of a job took, compared with the plan.

- Give the block a question as its name, such as "How long did the last 10 runs take?". The name
  becomes the chart's title.
- Each bar is one run. A dashed line marks the planned time (`-Planned`).
- A run is over plan when it takes longer than `-Planned` times `-SlowFactor`. Runs over plan are
  orange. Failed runs are red, and striped where the bar has room.
- Hover or focus a bar to see its date, value and state, so the state does not rest on colour alone.

Details:

- Pass the run times as numbers. A value that is not a number of 0 or more is left out with a
  warning.
- The chart keeps the last 100 runs. A history without runs is left out.
- The bars are one Tab stop. The arrow keys, Home and End move between them.

## Search and export

`-Search` adds a search field. It searches the title, the subtitle, the type and every text of the
details. When the search or the type filter hides every event of the shown period, a line over the
calendar says so (label `noMatch`). Screen readers announce it.

`-Export` adds an Export menu with `Json`, `Csv`, `Xlsx` and `Ics`. Each entry has a hint on what it is
for. An export holds the events the reader sees: the visible range, after search and type filter. It
includes events scrolled out of sight. The browser builds the file.

- JSON keeps the structure: subtitle, resource ids and titles, and the detail blocks.
- CSV and XLSX have one row per event, with the detail texts in one column. CSV uses `;` where
  `-Locale` writes a decimal comma, else `,`.
- ICS writes times in UTC and all-day events as dates, for Outlook, Google and other calendars.

Next: [Events and updates](events.md).
