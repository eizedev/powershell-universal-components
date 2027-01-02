# Changelog

All notable changes to PowerShellUniversal.Component.Survey. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.3] - 2027-01-02

### Added

- `-Labels` takes `pageGone`, the message for a page that PSU no longer knows.
- On a touch screen the buttons for choosing a rank (`rankDropdownEnabled` of a ranking in a JSON definition) are 44 px high, like the others.

### Changed

- Error texts show the names, keys and values of a form with `‹` and `›` in place of angle brackets.

### Fixed

- A form in an old tab, whose page PSU no longer knows, said that the answers had been sent. It now says that nothing was sent and keeps them ([#622](https://github.com/eizedev/powershell-universal-components/issues/622)).
- The messages at fields, at panels and above the form stay when the reader switches between light and dark ([#656](https://github.com/eizedev/powershell-universal-components/issues/656)).
- A JSON definition may set every key of a currency mask, such as `prefix` and `suffix`. They were refused ([#617](https://github.com/eizedev/powershell-universal-components/issues/617)).
- The names `__proto__`, `constructor` and `prototype` are also refused as the `text` of an option, a row or a column without a `value`.
- A field with `choicesFromQuestion` keeps its answer while the other field's list loads, also on the light and dark switch. A ranking still loses it ([#603](https://github.com/eizedev/powershell-universal-components/issues/603)).
- Next and Finish also wait for a list in a repeating group, and stop when it failed ([#882](https://github.com/eizedev/powershell-universal-components/issues/882)).
- `Set-UDSurvey` left fields of a longer `-ClearOn` chain empty, depending on the order of the values ([#885](https://github.com/eizedev/powershell-universal-components/issues/885)).

## [0.1.2] - 2027-01-02

### Changed

- The default accent is a slightly darker blue, which is easier to read as text. Colours an app sets stay.
- What a reader fills in or switches has a stronger edge, with a contrast of 3:1 or more. `--psu-survey-border-field` sets it. Colours an app sets stay.
- On a touch screen fields and buttons are 44 px high. `--psu-survey-touch-size` sets it. The choices in a list stand 44 px apart.
- In a narrow form the buttons below it are as high as its fields. They were 54 px high.
- With a mouse a drop-down is as high as a text field. It was a few pixels higher.

## [0.1.1] - 2026-12-30

### Security

- SurveyJS 3.6.0 fixes [GHSA-hvgw-5cf5-7pw7](https://github.com/surveyjs/survey-library/security/advisories/GHSA-hvgw-5cf5-7pw7), a weakness of medium severity: a Multi-Select Matrix in a definition could change JavaScript objects that the whole page shares.
    - Who is affected: apps with version 0.1.0 that take a `-Definition` from someone they do not trust.
    - What to do: update to 0.1.1.

### Changed

- SurveyJS was updated from 3.5.0 to 3.6.0. A ranking question now shows the handle for dragging beside each entry without pointing at it. A JSON definition may use the new `rankDropdownEnabled`, which adds a list to each entry for choosing its rank.
- In the dark theme a form now stands on the grey of PSU's cards instead of a near black. In the light theme the edge of the cards is a little lighter. Colours an app sets stay.
- Body text grows with an app that sets a larger font.
- A remark given with `-Context` for a field in a table row or a repeated entry no longer reaches the scripts when that field has no remark area. The reader never saw it. The change comes with SurveyJS 3.6.0.
- PowerShell Universal 2027.1 is supported.
- No change in behaviour: the code for light and dark mode and for calling the app's scripts is now shared with other modules ([#716](https://github.com/eizedev/powershell-universal-components/issues/716)).

## [0.1.0] - 2026-12-23

### Added

- `New-UDSurvey` shows a form of steps, groups and fields, built with commands or from a SurveyJS definition ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- Lists load from PowerShell when the answers they depend on are there; an empty list can hide its field or step ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).
- `Set-UDSurvey` changes a form on the page, `ConvertTo-UDSurveyDefinition` gives its JSON ([#585](https://github.com/eizedev/powershell-universal-components/issues/585)).

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Survey-v0.1.3...HEAD
[0.1.3]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.3
[0.1.2]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.2
[0.1.1]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.1
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Survey-v0.1.0
