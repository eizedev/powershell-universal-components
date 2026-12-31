# Changelog

All notable changes to PowerShellUniversal.Component.Media. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- Corners are 8 instead of 4 pixels round and small text is 13 instead of 12 pixels, as in the other modules. Lines of text stand slightly further apart.
- Body text grows with an app that sets a larger font.
- The code behind `-Labels` is shared with the event calendar and the Gantt module; nothing changes for apps ([#644](https://github.com/eizedev/powershell-universal-components/issues/644)).

### Fixed

- A date without a time, such as `2026-12-29`, no longer shows one day early west of Greenwich ([#731](https://github.com/eizedev/powershell-universal-components/issues/731)).
- `New-UDCarousel`: a small picture that has the keyboard's focus stays in view when the carousel gets another size, such as after a phone is turned ([#767](https://github.com/eizedev/powershell-universal-components/issues/767)).

## [0.1.0] - 2026-12-25

### Added

- `New-UDCarousel` with `New-UDCarouselSlide`: slides of pictures or PSU components, in five types ([#626](https://github.com/eizedev/powershell-universal-components/issues/626)).
- `New-UDNumber` and `New-UDNumberGroup`: key figures that roll to their value ([#626](https://github.com/eizedev/powershell-universal-components/issues/626)).
- `New-UDGallery` with `New-UDGalleryImage`: pictures side by side, each in full size after a click ([#626](https://github.com/eizedev/powershell-universal-components/issues/626)).
- `New-UDImageCompare`: two pictures with a divider to move ([#626](https://github.com/eizedev/powershell-universal-components/issues/626)).
- `New-UDVideo`: video files with subtitles in the Video.js player ([#626](https://github.com/eizedev/powershell-universal-components/issues/626)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Media-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Media-v0.1.0
