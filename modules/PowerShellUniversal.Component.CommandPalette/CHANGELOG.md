# Changelog

All notable changes to PowerShellUniversal.Component.CommandPalette. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2027-01-02

### Added

- `New-UDCommandPalette`: one search for an app with Ctrl+K: its pages, actions (`-Items`) and searches on the server (`-Sources`).
- `New-UDCommandItem`: an entry for a page or a script, with a question before it runs, details, a text to copy, a role and entries of its own.
- `New-UDCommandSource`: a place to search, with its own prefix, role and number of hits. Sources do not wait for one another.
- A help for readers, which `?` opens: the keys, and what can be searched.
- `Out-UDCommandData`: the total number of hits, and a page that shows all of them.
- `Show-UDCommandPalette` and `Hide-UDCommandPalette`: open the palette from a script, also with a text, and close it.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.CommandPalette-v0.1.0...HEAD
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.CommandPalette-v0.1.0
