# Changelog

All notable changes to PowerShellUniversal.Component.Gantt. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.2] - 2027-01-02

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- The search field and the task form's fields have a stronger edge, with a contrast of 3:1 or more. `--psu-gantt-border-field` sets it.
  Without it they follow `--psu-gantt-border` or `--psu-chart-grid`. The form's fields no longer follow `--psu-gantt-border-strong`.
- On a touch screen buttons and the search field take a tap on 44 px and look the same. The task form's fields are 44 px high.

### Fixed

- Excel export: in a column of type `boolean`, the texts `False` and `0` become FALSE instead of TRUE. Texts other than true, false and numbers stay text.

## [0.1.1] - 2026-12-31

### Added

- `-ColorMap @{ Test = '#d97d00'; Build = '#1771be', '#71b7ff' }` gives a type a fixed colour, as in the ECharts and EventCalendar modules.

### Changed

- The default type colours are the calendar's new ones. The borders of the first eight stay apart with a colour vision deficiency too. Colours an app sets stay.
- Tasks have a stronger tint in the light theme, a done part slightly weaker in the dark one. `--psu-gantt-tint` and `--psu-gantt-progress-tint` set them.
- The done part of a phase is a line under its title. `--psu-gantt-summary-progress-width` sets it. A fill set with `--psu-gantt-summary-progress-tint` stays.
- No change in behaviour: the shared code for light and dark mode was updated ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).
- The code that offers a file for download is now shared with the barcode module; exports behave as before ([#621](https://github.com/eizedev/powershell-universal-components/issues/621)).
- The default colours, sizes and spacing it has in common with other modules now come from one shared file.
- In the dark theme it now stands on the grey of PSU's cards instead of a near black, with lines to match. Colours an app sets stay.

### Fixed

- The XLSX export makes only date values and texts such as `2026-11-03` dates. `Phase 2` in a `-Fields` column and dates before March 1900 stay text ([#673](https://github.com/eizedev/powershell-universal-components/issues/673)).
- Blank text, `0x1F`, numbers with more than 15 digits and `007` stay text in the exports of a `-Fields` column of numbers ([#586](https://github.com/eizedev/powershell-universal-components/issues/586)).

## [0.1.0] - 2026-12-26

### Added

- `New-UDGantt`: a Gantt chart and roadmap with a detail panel, search, export and editing ([#644](https://github.com/eizedev/powershell-universal-components/issues/644)).
- `ConvertTo-UDGanttData`: tasks from SQL, REST or PowerShell ([#644](https://github.com/eizedev/powershell-universal-components/issues/644)).
- `Set-UDGanttData`: new tasks for a chart on the page ([#644](https://github.com/eizedev/powershell-universal-components/issues/644)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Gantt-v0.1.1...HEAD
[0.1.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Gantt-v0.1.0...PowerShellUniversal.Component.Gantt-v0.1.1
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Gantt-v0.1.0
