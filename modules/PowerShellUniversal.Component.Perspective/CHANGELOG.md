# Changelog

All notable changes to PowerShellUniversal.Component.Perspective. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Added

- `Private/SHARED.txt` in the built module: hashes of the shared code it was built from.
- A toolbar above every viewer (**Edit view**, **Table**, **Chart**); `-Labels` translates it, `-NoToolbar` hides it.
- `examples/showcase.ps1`, an app with four example pages.

### Changed

- No change in behaviour: the shared code for light and dark mode was updated ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).
- Perspective 5.13.1, with a fix for touch screens and iOS ([#562](https://github.com/eizedev/powershell-universal-components/issues/562)).
- **Close** on the only view starts it again from the parameters, so a reader is never left with an empty viewer ([#562](https://github.com/eizedev/powershell-universal-components/issues/562)).
- The shared light and dark detection watches the new ECharts theme properties ([#362](https://github.com/eizedev/powershell-universal-components/issues/362), [#397](https://github.com/eizedev/powershell-universal-components/issues/397), [#367](https://github.com/eizedev/powershell-universal-components/issues/367), [#368](https://github.com/eizedev/powershell-universal-components/issues/368), [#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- All viewers on a page share one light and dark detection ([#257](https://github.com/eizedev/powershell-universal-components/issues/257)).
- The bundle loads Perspective's themes with webpack's own CSS support ([#321](https://github.com/eizedev/powershell-universal-components/issues/321)).
- `ConvertTo-PSUComponentData` keeps its C# converter in `RowConverter.cs`, one helper per file.
- Data conversion is about ten times faster for large DataTables.
- The component passes the React hooks lint rules ([#217](https://github.com/eizedev/powershell-universal-components/issues/217)).
- The PowerShell Gallery links the module's docs page ([#200](https://github.com/eizedev/powershell-universal-components/issues/200)).

### Fixed

- New `columnNames` with the same rows reach the viewer at once.
- In dark mode, the chart picker no longer turns white under the mouse.
- The status bar and the settings follow the app's light or dark mode, not the operating system's ([#562](https://github.com/eizedev/powershell-universal-components/issues/562)).
- The viewer frees a half-built table when new rows hold a value the table refuses.
- `-Filter` accepts the expression columns of `-Config`; a number expression takes number values ([#569](https://github.com/eizedev/powershell-universal-components/issues/569), [#571](https://github.com/eizedev/powershell-universal-components/pull/571), thanks @jay23606).

## [0.1.0] - 2026-11-06

### Added

- `New-UDPerspective` on Perspective 5.7 (`@perspective-dev`): datagrid, pivot (`-GroupBy`, `-SplitBy`,
  `-Aggregates`) and charts, starting view from `-Plugin`, `-Columns`, `-Sort`, `-Filter`, `-Config`;
  readers rearrange it in the configuration panel.
- Data straight from DataTables, REST results and PowerShell objects with the original column names
  and typed columns (dates as dates).
- `-OnClick` with the clicked row and its group/split filter; light and dark theme following the app;
  WebAssembly bundled, no internet access needed.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Perspective-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Perspective-v0.1.0
