# Changelog

All notable changes to PowerShellUniversal.Component.EventCalendar.Demo. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.3] - 2026-12-31

### Fixed

- The components show English texts and formats in every browser, like the rest of the app ([#614](https://github.com/eizedev/powershell-universal-components/issues/614)).

## [0.1.2] - 2026-12-25

### Fixed

- When several people booked or moved a booking on the Rooms page at the same moment, the check could refuse a valid
  booking or accept one with somebody else's times. The app kept the check as a script block in a variable, so
  bookings checked at the same time could overwrite each other's values. It is now a function in a new file, `Apps/Read-RoomBooking.ps1`,
  so `Showcase.ps1` alone no longer books or moves. If you copied the app or its Rooms page, copy it again as the
  [documentation](https://powershell-universal-components.eize.dev/eventcalendar/demo/) says.

## [0.1.1] - 2026-12-23

### Changed

- Requires PowerShellUniversal.Component.EventCalendar 0.1.1, which has a security fix for the CSV export.

## [0.1.0] - 2026-12-14

### Added

- `New-UDEventCalendarShowcase`: an app with operations, team and rooms pages and generated data ([#440](https://github.com/eizedev/powershell-universal-components/issues/440)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar.Demo-v0.1.3...HEAD
[0.1.3]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar.Demo-v0.1.2...PowerShellUniversal.Component.EventCalendar.Demo-v0.1.3
[0.1.2]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar.Demo-v0.1.1...PowerShellUniversal.Component.EventCalendar.Demo-v0.1.2
[0.1.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.EventCalendar.Demo-v0.1.0...PowerShellUniversal.Component.EventCalendar.Demo-v0.1.1
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.EventCalendar.Demo-v0.1.0
