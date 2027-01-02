# Changelog

All notable changes to PowerShellUniversal.Component.CommandPalette. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

### Added

- `New-UDCommandPalette`: one search for an app with Ctrl+K: its pages, actions (`-Items`) and searches on the server (`-Sources`).
- `New-UDCommandItem`: an entry for a page or a script, with a question before it runs, details, a role and entries of its own.
- `New-UDCommandSource`: a place to search, with its own prefix, role and number of hits. Sources do not wait for one another.
- `Out-UDCommandData`: the total number of hits, and a page that shows all of them.
- `Show-UDCommandPalette` and `Hide-UDCommandPalette`: open the palette from a script, also with a text, and close it.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/commits/main/modules/PowerShellUniversal.Component.CommandPalette
