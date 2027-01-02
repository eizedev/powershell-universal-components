# Changelog

All notable changes to PowerShellUniversal.Component.EventCalendar. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.3] - 2027-01-02

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- The search field has a stronger edge, with a contrast of 3:1 or more. `--psu-calendar-border-field` sets it.
  Without it the field follows `--psu-calendar-border` or `--psu-chart-grid`, as before.
- On a touch screen buttons and the search field take a tap on 44 px and look the same. `--psu-calendar-touch-size` sets it.

### Fixed

- Excel export: in a column of type `boolean`, the texts `False` and `0` become FALSE instead of TRUE. Texts other than true, false and numbers stay text.

## [0.1.2] - 2026-12-31

### Added

- `-ColorMap @{ Failed = '#c62828'; Backup = '#1771be', '#71b7ff' }` gives a type a fixed colour, as in the ECharts module.
- `--psu-calendar-event-border-width` sets the border of the events; `0px` draws none.
- `--psu-calendar-event-gap` sets the gap inside the ring of a selected or focused event.
- The module is tested with PowerShell Universal 2027.1 too.

### Changed

- The twelve default type colours are new. The borders of the first eight stay apart with a colour vision deficiency too. Colours an app sets stay.
- Events have a stronger tint and a fine border in their type's colour. `--psu-calendar-event-tint` sets the tint.
- In the run history, failed runs are red with stripes instead of a pale fill, and runs over the plan a clearer orange. Colours an app sets stay.
- The time and subtitle of an event are between `--psu-calendar-muted` and the text colour.
- The ring of the selected event is wider and has the accent colour, as in the Gantt chart. `--psu-calendar-selected` and `-selected-width` set it.
- The event the keyboard is on has a dashed line in the text colour, or dashes in the ring when it is selected.
- The toolbar, the detail panel, the type filter and the export menu share their code with the new Gantt module; nothing changes for apps ([#644](https://github.com/eizedev/powershell-universal-components/issues/644)).
- The code that offers a file for download is now shared with the barcode module; exports behave as before ([#621](https://github.com/eizedev/powershell-universal-components/issues/621)).
- The default colours, sizes and spacing it has in common with other modules now come from one shared file.
- In the dark theme it now stands on the grey of PSU's cards instead of a near black, with lines to match. Colours an app sets stay.

### Fixed

- In the XLSX export, the times of an event before March 1900 are text, as Excel has no such dates ([#673](https://github.com/eizedev/powershell-universal-components/issues/673)).
- The panel says that the details could not be loaded when PSU did not run `-DetailContent`, such as after the sign-in ended ([#623](https://github.com/eizedev/powershell-universal-components/issues/623)).

## [0.1.1] - 2026-12-23

### Added

- `--psu-calendar-font-size-event` sets the text size of the events. Its default is `--psu-calendar-font-size-small` ([#494](https://github.com/eizedev/powershell-universal-components/issues/494)).

### Changed

- The default height is 680 px instead of 640 px. `-Height` or `--psu-calendar-height` sets another one ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- The divider can go back to a `--psu-calendar-panel-width` wider than 60 %; the calendar then keeps at least 20 % of the width ([#493](https://github.com/eizedev/powershell-universal-components/issues/493)).
- EventCalendar 5.24.2: with `-OnChange`, an event held on a touch screen stays selected, has a handle to resize it, and a swipe on it moves it ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).
- The events' text size follows `--psu-calendar-font-size-event`, no longer `--psu-calendar-font-size`, except for the titles in the list ([#494](https://github.com/eizedev/powershell-universal-components/issues/494)).

### Fixed

- **Security:** in the CSV export, a text can no longer call a function, start a program or read a file when split at a comma, `;`, `|` or tab ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- The CSV export adds a `'` in more places: inside or at the end of some texts, and before a formula that follows blanks ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- A number in a text column, such as `-5` or `+49 30 1234567`, no longer gets a leading `'` in the CSV export ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- A link in `-Details` with an address the panel does not open shows as text with a warning, instead of costing the event all its details.
- `New-UDEventCalendarHistory` leaves out a `-Planned` that is not a number of 0 or more, with a warning.
- An empty `-Planned` of `New-UDEventCalendarHistory`, such as NULL from SQL, no longer marks every run slow.
- A `-SlowFactor` that is not a number from 1 to 100 counts as 1.15, with a warning instead of an error; an empty one without a warning.
- The CSV and XLSX exports leave out invisible characters that change the text direction.
- An XLSX export opens in Excel with a text longer than 32,767 characters, which is cut.
- An XLSX export leaves out characters Excel refuses, so that Excel opens it.
- A sheet name Excel refuses, such as `History`, is changed in the XLSX export.
- A day of the month shows as many events as fit: three at the default height, two on a phone or in a month of six weeks ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- In a calendar too low for two events a day, the month scrolls ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- In a narrow calendar, the link to a day's other events is short, such as *+3* ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- An event's title, time and subtitle share one size and baseline, except in the list; with the default theme, titles grow by about 1 px ([#494](https://github.com/eizedev/powershell-universal-components/issues/494)).
- An event comes back when the `-OnDelete` script fails, and a line over the calendar says so (label `deleteFailed`) ([#475](https://github.com/eizedev/powershell-universal-components/issues/475)).
- The ICS export leaves out control characters its format does not allow.
- Short events in the week and day views show whole lines, the title first, instead of lines cut in half, and are at least one line high ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the timeline, the texts of a long event no longer print over each other while it scrolls. They stay in view, the title and the time the longest ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the timeline, a short event no longer covers the one that follows: that one moves a line down ([#468](https://github.com/eizedev/powershell-universal-components/issues/468)).
- An event with room for one line in the week and day views shows its start beside the title if it fits ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the week and day views, the texts of a long event no longer print over its title while it scrolls ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- The detail panel no longer jumps when the divider is first moved, and can be dragged back to its starting width, also on right-to-left pages ([#493](https://github.com/eizedev/powershell-universal-components/issues/493)).
- Every view shows an event without an end that starts at the first shown hour, such as midnight ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).
- `-OnChange` no longer runs when a reader holds or drops an event where it was ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).

## [0.1.0] - 2026-12-14

### Added

- `New-UDEventCalendar`: resource timeline, week, month and list views of EventCalendar, opening where something happens ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- `ConvertTo-UDEventCalendarData` for SQL, REST and PowerShell rows, with warnings for rows it cannot place; `Set-UDEventCalendarData` sends new data ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- The detail panel from data (`New-UDEventCalendarLink`, `-Table`, `-History`) or PSU components (`-DetailContent`), with a movable divider ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Search, a type filter and an Export menu with JSON, CSV, XLSX and ICS of the events a reader sees ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Events to PowerShell: `-OnEventClick`, `-OnChange`, `-OnCreate`, `-OnDelete`, `-OnAction`, and `-LoadEvents` for the visible range ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- `Get-UDElement` returns the view, range, selection, filters, Enlarge and the panel's state ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- A framed calendar with Enlarge and Full screen, light and dark through `--psu-calendar-*` tokens for every colour, size and space ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Keyboard and screen reader use: a focus ring on every control, the selected event marked, status lines for empty and failed states ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.2...HEAD
[0.1.2]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.1...PowerShellUniversal.Component.EventCalendar-v0.1.2
[0.1.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.0...PowerShellUniversal.Component.EventCalendar-v0.1.1
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.EventCalendar-v0.1.0
