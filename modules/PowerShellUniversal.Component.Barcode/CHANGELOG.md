# Changelog

All notable changes to PowerShellUniversal.Component.Barcode. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- In the dark theme it now stands on the grey of PSU's cards instead of a near black, with lines to match. Colours an app sets stay.
- Buttons are 36 instead of 32 pixels high and small text is 13 instead of 12 pixels, as in the other modules.
- Body text grows with an app that sets a larger font.

## [0.1.0] - 2026-12-29

### Added

- `New-UDBarcode` shows a QR code or one of 15 other codes, such as Code 128, EAN-13, DataMatrix and GS1 ([#730](https://github.com/eizedev/powershell-universal-components/pull/730)).
- A content the type cannot hold, such as an umlaut in Code 128, is refused with an error ([#730](https://github.com/eizedev/powershell-universal-components/pull/730)).
- A logo in the middle of a QR code, your own colours, and a button that saves the code as PNG or SVG ([#730](https://github.com/eizedev/powershell-universal-components/pull/730)).
- A button shows the code on the full screen, or in the whole browser window where a phone has no full screen ([#730](https://github.com/eizedev/powershell-universal-components/pull/730)).
- `Set-UDBarcode` changes the content of a code on the page ([#730](https://github.com/eizedev/powershell-universal-components/pull/730)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Barcode-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Barcode-v0.1.0
