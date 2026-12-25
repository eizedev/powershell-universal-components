# Changelog

All notable changes to PowerShellUniversal.Component.Survey. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- The code that calls the app's scripts and waits for their answer is now shared with the tour module; forms behave as before.

## [0.1.0] - 2026-12-23

### Added

- `New-UDSurvey` shows a form of steps, groups and fields, built with commands or from a SurveyJS definition ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- Lists load from PowerShell when the answers they depend on are there; an empty list can hide its field or step ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- `Set-UDSurvey` changes a form on the page, `ConvertTo-UDSurveyDefinition` gives its JSON ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Survey-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.0
