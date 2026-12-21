# Changelog

All notable changes to PowerShellUniversal.Component.EventCalendar. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- EventCalendar 5.24.2: an event a reader holds on a touch screen stays selected, with a handle at its end to resize it ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).

### Fixed

- Every view shows an event without an end that starts at the first shown hour, such as midnight ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).
- `-OnChange` no longer runs when a reader holds or drops an event where it was ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).
- After a move or resize on a touch screen the panel shows that event, so Delete removes the outlined one ([#526](https://github.com/eizedev/powershell-universal-components/issues/526)).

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

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.EventCalendar-v0.1.0
