# Changelog

All notable changes to PowerShellUniversal.Component.Tour. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- Body text grows with an app that sets a larger font; the borders of windows and lists match the other modules.

## [0.1.0] - 2026-12-25

### Added

- `New-UDTour` and `New-UDTourStep`: a guided tour over one or several pages, with steps that wait until the reader did them ([#627](https://github.com/eizedev/powershell-universal-components/issues/627)).
- `Start-UDTour`, `Stop-UDTour`, `Step-UDTour`, `Show-UDTourMessage` and `Reset-UDTour` control a tour from PowerShell ([#627](https://github.com/eizedev/powershell-universal-components/issues/627)).
- `New-UDHighlight`, `Show-UDHighlight` and `Hide-UDHighlight` light up one component ([#627](https://github.com/eizedev/powershell-universal-components/issues/627)).
- `New-UDHint`, `New-UDHintGroup` and `Set-UDHintGroup`: points that open a small window until the reader has seen it ([#627](https://github.com/eizedev/powershell-universal-components/issues/627)).
- `New-UDChecklist`, `New-UDChecklistItem` and `Set-UDChecklist`: first steps that tick themselves off ([#627](https://github.com/eizedev/powershell-universal-components/issues/627)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Tour-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Tour-v0.1.0
