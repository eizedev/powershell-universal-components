# Changelog

All notable changes to PowerShellUniversal.Component.EventCalendar. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-23

### Added

- `--psu-calendar-font-size-event` sets the text size of the events. Its default is `--psu-calendar-font-size-small` ([#494](https://github.com/eizedev/powershell-universal-components/issues/494)).

### Changed

- The default height is 680 px instead of 640 px. `-Height` or `--psu-calendar-height` sets another one ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- Once the divider has been moved, the calendar keeps at least 20 % of the width, also when `--psu-calendar-panel-width` is wider ([#493](https://github.com/eizedev/powershell-universal-components/issues/493)).
- EventCalendar 5.24.2: an event held on a touch screen stays selected, shows in the panel and has a handle at its end to resize it ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).

### Fixed

- **Security:** a text in the CSV export can no longer call a function, start a program or read another file when a spreadsheet splits the file at a comma, a semicolon, a `|` or a tab.
  Such a place inside a text now gets a leading `'`, and so do every `=` there and a first title that starts with `sep=`. Plain arithmetic there, such as `;-A1`, stays as it is.
  A number in a text column, such as `-5` or `+49 30 1234567`, no longer gets one ([CSV export](https://powershell-universal-components.eize.dev/security/#csv-export)).
- The CSV export writes numbers with the digits 0 to 9 and a plain `-` in every language, so that programs read them as numbers.
  It leaves out invisible characters that change the text direction.
- A link in `-Details` with an address the panel does not open, such as an empty one, no longer costs the event all its details.
  It shows as text, and `ConvertTo-UDEventCalendarData` warns with its label. `New-UDEventCalendarLink` no longer fails for such an address.
- A `-Planned` of `New-UDEventCalendarHistory` that is no number leaves out the plan with a warning, instead of the event's details.
  An empty one, such as NULL from SQL, no longer marks every run slow. An empty `-SlowFactor` counts as 1.15.
- The ICS export leaves out control characters its format does not allow.
- An XLSX export opens in Excel when a text holds more than 32,767 characters, half of a surrogate pair or the characters U+FFFE and U+FFFF, or a number is infinite. The text is cut or the characters are left out. Invisible characters that change the text direction are left out too, also when a text names them by number, as in `_x202E_`. A sheet name Excel refuses, such as `History`, is changed.
- A day of the month shows as many events as fit, three at the default height; a low calendar scrolls to keep room for two, a narrow one shows *+3* ([#551](https://github.com/eizedev/powershell-universal-components/issues/551)).
- Short events in the week and day views show whole lines, the title first, instead of lines cut in half, and are at least one line high ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the timeline, the texts of a long event no longer print over each other while it scrolls. They stay in view, the title and the time the longest ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the timeline, a short event no longer covers the one that follows: that one moves a line down ([#468](https://github.com/eizedev/powershell-universal-components/issues/468)).
- An event's title, time and subtitle have one size and one baseline. With the default theme, titles grow from about 12 to 13 px ([#494](https://github.com/eizedev/powershell-universal-components/issues/494)).
- An event with room for one line in the week and day views shows its start beside the title if it fits ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- In the week and day views, the texts of a long event no longer print over its title while it scrolls ([#501](https://github.com/eizedev/powershell-universal-components/issues/501)).
- An event comes back when the `-OnDelete` script fails, and a line over the calendar says so ([#475](https://github.com/eizedev/powershell-universal-components/issues/475)).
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

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.1...HEAD
[0.1.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.0...PowerShellUniversal.Component.EventCalendar-v0.1.1
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.EventCalendar-v0.1.0
