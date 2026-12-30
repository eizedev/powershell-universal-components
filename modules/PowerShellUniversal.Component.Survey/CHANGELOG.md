# Changelog

All notable changes to PowerShellUniversal.Component.Survey. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- SurveyJS was updated from 3.5.0 to 3.6.0. In a ranking question, the drag handle and the corners look slightly different.
- No change in behaviour: the shared code for light and dark mode was updated ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).
- In the dark theme it now stands on the grey of PSU's cards instead of a near black, with lines to match. Colours an app sets stay.
- Body text grows with an app that sets a larger font.
- A remark given with `-Context` for a field without a remark area, such as a line of text in a table row, no longer reaches the scripts. The reader never saw it.
- The code that calls the app's scripts and waits for their answer is now shared with the tour module; forms behave as before.

## [0.1.0] - 2026-12-23

### Added

- `New-UDSurvey` shows a form of steps, groups and fields, built with commands or from a SurveyJS definition ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- Lists load from PowerShell when the answers they depend on are there; an empty list can hide its field or step ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- `Set-UDSurvey` changes a form on the page, `ConvertTo-UDSurveyDefinition` gives its JSON ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Survey-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.0
