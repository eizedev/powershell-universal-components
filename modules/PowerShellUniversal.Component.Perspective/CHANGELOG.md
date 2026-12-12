# Changelog

All notable changes to PowerShellUniversal.Component.Perspective. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Added

- `Private/SHARED.txt` in the built module: the content hashes of the repository's `shared/` code it was
  built from, to compare two builds or releases.
- A toolbar above every viewer: **Edit view** opens and closes the editor, **Table** and **Chart** switch
  between the grid and the chart the reader picked last (`-ChartPlugin`, Y Bar by default). `-Labels`
  translates it, `-NoToolbar` hides it.
- `examples/showcase.ps1`: an app with pages for tickets, assets across source systems and costs, and
  one that explains the three steps of the editor.

### Changed

- The light and dark detection the modules share also watches `--psu-chart-facet-title-gap` and
  `--psu-chart-axis-name-max`, theme properties of the ECharts module. The viewer looks and behaves the same
  ([#362](https://github.com/eizedev/powershell-universal-components/issues/362),
  [#397](https://github.com/eizedev/powershell-universal-components/issues/397)).
- The viewers also follow a stylesheet that changes one of the new `--psu-chart-trend-*` and
  `--psu-chart-pareto-*` properties of the charts: the list of theme properties is shared code. The
  viewers do not use them ([#367](https://github.com/eizedev/powershell-universal-components/issues/367),
  [#368](https://github.com/eizedev/powershell-universal-components/issues/368)).
- The shared detection also watches the new colour properties of the charts for text on fills,
  waterfall steps, shades, full screen and errors (`--psu-chart-fill-text-dark` and others). The
  viewers do not use them ([#381](https://github.com/eizedev/powershell-universal-components/issues/381)).
- All viewers on a page share one light and dark detection instead of one each. The viewer
  looks the same
  ([#257](https://github.com/eizedev/powershell-universal-components/issues/257)).
- The bundle adds Perspective's themes with webpack's own CSS support instead of css-loader and
  style-loader. The page gets the same CSS rules
  ([#321](https://github.com/eizedev/powershell-universal-components/issues/321)).
- `ConvertTo-PSUComponentData`, the data conversion all modules share, keeps its C# converter in
  `RowConverter.cs` and its helpers one function per file. The rows it returns are unchanged.
- Data conversion is about ten times faster (a DataTable of 5000 rows and 12 columns: 2.4 to 2.9 s
  before, about 40 ms now, measured on a PSU test instance): no function call per cell, and large
  DataTables go through a small class compiled on first use (Add-Type, once per PSU process). The rows
  the component gets are the same as before.
- The component passes the React hooks lint rules, which are now errors in CI: the latest props
  for its event handlers are kept in a ref written in an effect, not during render
  ([#217](https://github.com/eizedev/powershell-universal-components/issues/217)). Clicks, the toolbar and the theme switch
  work as before.
- The PowerShell Gallery links the docs: the project link (`ProjectUri`) is the module's page on
  the docs site, no longer the repository, and the description names it in its first sentence
  ([#200](https://github.com/eizedev/powershell-universal-components/issues/200)).

### Fixed

- New `columnNames` with the same rows (`Set-UDElement -Properties @{ columnNames = ... }`) reach the
  viewer. Before, they waited for the next new data. As with new columns in the data, the view then
  starts again from the parameters.
- In dark mode, the chart picker at the top of the editor no longer turns white under the mouse.
- When new rows hold a value the table refuses, the viewer frees the half-built table in its worker.
  Before, its memory stayed until the reader closed the page.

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
