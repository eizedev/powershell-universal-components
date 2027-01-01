# Changelog

All notable changes to PowerShellUniversal.Component.ECharts.Demo. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.7.1] - 2027-01-01

### Fixed

- The Ticket report and Data platform pages open faster: they count their rows once instead of once per day or source.

### Changed

- Needs ECharts 0.7.1, with texts on lines that can be read and a service review whose values fit a phone.

## [0.7.0] - 2026-12-31

### Changed

- The network path on the Data platform page is easier to read: no line with ports crosses another. A click on a line or
  a device shows its interfaces.
- Needs ECharts 0.7.0, with larger text and the colours of the other modules.

## [0.6.1] - 2026-12-31

### Changed

- Good, warning and bad have the same colours as in the other modules.
- The heatmaps for coverage and network use are in shades of blue instead of red to green.

## [0.6.0] - 2026-12-29

### Added

- Two charts on the Technical page: one in the colours of the app, one in its own ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).

### Changed

- Requires PowerShellUniversal.Component.ECharts 0.6.0, which supports PowerShell Universal 2026.3 and 2027.1.

### Fixed

- The components show English texts and formats in every browser, like the rest of the app ([#614](https://github.com/eizedev/powershell-universal-components/issues/614)).

## [0.5.1] - 2026-12-23

### Changed

- Requires PowerShellUniversal.Component.ECharts 0.5.1, which has a security fix for the CSV export.

### Fixed

- The Benchmark page takes only the numbers of points it offers.

## [0.5.0] - 2026-12-12

### Added

- A Pareto chart on the Bars page ([#412](https://github.com/eizedev/powershell-universal-components/pull/412)).

### Changed

- Requires PowerShellUniversal.Component.ECharts 0.5.0.
- The Live page appends new rows from one shared sampler ([#412](https://github.com/eizedev/powershell-universal-components/pull/412)).

### Fixed

- Small multiples on the Intraday page are high enough on a phone ([#365](https://github.com/eizedev/powershell-universal-components/issues/365)).
- The events cards on the Operations page include today ([#366](https://github.com/eizedev/powershell-universal-components/issues/366)).

## [0.4.0] - 2026-12-11

### Added

- The Basics page has a chart whose last click and zoom a button reads with `Get-UDElement`.
- The Ticket report shows every closed ticket's lead time per team as a strip, coloured by priority,
  under the boxplot of the same data
  ([#353](https://github.com/eizedev/powershell-universal-components/issues/353)).
- The Operations page shows changes and incidents of the last seven days per service, and alerts on
  24 servers, as events. With six services each gets its own time line; the 24 servers share one
  time axis ([#354](https://github.com/eizedev/powershell-universal-components/issues/354)).

### Changed

- The Finance page's year-to-date chart marks October as preliminary with a band over that one month ([#350](https://github.com/eizedev/powershell-universal-components/issues/350)).
- The small multiples on the Intraday page are 60 % of the window high instead of 460 px
  ([#190](https://github.com/eizedev/powershell-universal-components/issues/190)).
- Requires PowerShellUniversal.Component.ECharts 0.4.0. It has `Get-UDElement` for charts
  ([#159](https://github.com/eizedev/powershell-universal-components/issues/159)) and places the
  labels of close average lines apart: the Ticket report no longer moves the previous period's label
  to the start of its line ([#237](https://github.com/eizedev/powershell-universal-components/issues/237)).
- The Bars page names its last card "Monthly trend as stacked bars, close together", which it shows.
  The diverging survey chart lost an `-Options` entry that changed nothing.
- The help and README say that the generated data counts its dates from today.
- The PowerShell Gallery links the docs: the project link (`ProjectUri`) is the module's page on
  the docs site, no longer the repository, and the description names it in its first sentence
  ([#200](https://github.com/eizedev/powershell-universal-components/issues/200)).

### Fixed

- Ticket report, "Opened per day: this period vs previous period": the period ends on the day of the
  newest ticket. Before, it ended today, and the generated tickets end yesterday and stay cached for
  days, so the last days of "This period" dropped to 0.
- The same chart labels the previous period's average at the start of its line. The two "Average"
  labels overlapped at the right edge when the averages were close.
- The "Tickets per day" chart of the Ticket report no longer fails on a server whose culture writes
  dates other than en-US does, such as de-DE.

## [0.3.0] - 2026-11-09

### Changed

- Requires PowerShellUniversal.Component.ECharts 0.3.0.
- Two stacked bar charts with ten series each show the tooltip of the hovered segment and the total,
  and the same chart with `-TooltipMode Axis`.

## [0.2.0] - 2026-11-06

### Changed

- Requires PowerShellUniversal.Component.ECharts 0.2.0.
- Charts of job and support states (backup nights, backup windows, jobs per hour, VMs by support
  status) colour each state the same in every chart with `-ColorMap` instead of a palette in the order
  the states happen to appear.

## [0.1.0] - 2026-11-06

### Added

- `New-UDEChartShowcase`: the showcase app of PowerShellUniversal.Component.ECharts as a module.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.6.1...HEAD
[0.6.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.6.0...PowerShellUniversal.Component.ECharts.Demo-v0.6.1
[0.6.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.5.1...PowerShellUniversal.Component.ECharts.Demo-v0.6.0
[0.5.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.5.0...PowerShellUniversal.Component.ECharts.Demo-v0.5.1
[0.5.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.4.0...PowerShellUniversal.Component.ECharts.Demo-v0.5.0
[0.4.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.3.0...PowerShellUniversal.Component.ECharts.Demo-v0.4.0
[0.3.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.2.0...PowerShellUniversal.Component.ECharts.Demo-v0.3.0
[0.2.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.ECharts.Demo-v0.1.0...PowerShellUniversal.Component.ECharts.Demo-v0.2.0
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.ECharts.Demo-v0.1.0
