# Changelog

All notable changes to PowerShellUniversal.Component.EventCalendar. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Added

- `New-UDEventCalendar`: resource timeline, week, month and list views of EventCalendar, with a detail panel per event ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Search, a type filter, and an Export menu with JSON, CSV, XLSX and ICS of the events a reader sees ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Events to PowerShell: `-OnEventClick`, `-OnChange` (move, resize), `-OnCreate` (select), `-OnDelete` and `-OnAction` ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- `-LoadEvents` for the visible range, and PSU components in the panel through `-DetailContent` ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- One framed surface with a toolbar band, light and dark through `--psu-calendar-*` tokens for every colour, size and space, slim themed scrollbars ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- `Get-UDElement` with view, range, selection, filters, Enlarge and the collapsed panel ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Enlarge and Full screen in the toolbar, and a detail panel that collapses to a strip and opens again on an event click ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Event chips in a tint of their type colour, title first, with the whole text as tooltip ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- A divider between calendar and panel that the mouse and the keyboard move; `Get-UDElement` returns `panelShare` ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- The timeline opens at the current time or the first event, with wider columns and no empty event chips ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- A whole focus ring on every control, in each view and width ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- Line icons, `-Actions` with an icon, and a two-row toolbar, one row for the data and one for the display; narrow rows show icons with tips ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
- `ConvertTo-UDEventCalendarData`, `New-UDEventCalendarLink`, `New-UDEventCalendarTable`, `New-UDEventCalendarHistory` and `Set-UDEventCalendarData` ([#438](https://github.com/eizedev/powershell-universal-components/issues/438)).
