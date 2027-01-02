# Changelog

All notable changes to PowerShellUniversal.Component.Pivot. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: [SemVer](https://semver.org/).

## [Unreleased]

## [0.22.0] - 2027-01-02

### Added

- `-ColorMap` gives a name a fixed colour in the report's chart, such as red for Failed, with the same map as in
  the chart, calendar and Gantt modules.
- Colour scale: **Neutral middle** sets the value that gets the middle colour, such as 0. In a view it is
  `midpoint` ([Views](https://powershell-universal-components.eize.dev/pivot/views/#colour-scales-and-data-bars)). An own value goes
  back to automatic when a reader changes the value's aggregation or **Show as**. Files from `Invoke-UDPivotReport` follow
  it with pivotkit-cli 0.15.0 or pivotkit-server 0.16.0, or later.
- `--psu-chart-9` to `--psu-chart-12` set the chart's series colours 9 to 12, as in the other modules.
- `-Labels` has new texts for the neutral middle. An app with a language of its own adds them; until then they show in
  the language of `-Locale`: `scaleMiddle`, `scaleMiddleAuto`, `scaleMiddleAutoNote`, `scaleMiddleHint`,
  `scaleMiddleKeywords`, `scaleMiddleOwn`, `scaleMiddleOwnNote`, `scaleMiddlePercent`, `scaleMiddleZero` and
  `scaleMiddleZeroNote`.

### Changed

- **Breaking:** data bars have the colour `--psu-pivot-heat-high`, no longer `--psu-chart-1`. An app that set
  `--psu-chart-1` for them sets `--psu-pivot-heat-high` too. It also colours the highest values of the heatmap and of a
  colour scale without own colours ([Upgrading](https://powershell-universal-components.eize.dev/upgrading/#pivot)).
- The report has the look of the other modules ([#827](https://github.com/eizedev/powershell-universal-components/issues/827)).
  Colours, corners and fonts your stylesheet sets stay.
    - The accent is the shared blue `#176bc4` instead of `#1976d2`, and the zones have the shared
      blue, orange and green.
    - Buttons, chips and fields have corners of 8 pixels instead of 7. The toolbar's buttons are 36 pixels high
      instead of 33, and the distances are a little smaller.
    - The lines of the table and the chart have the chart module's greys, and shadows are neutral.
- The chart has the twelve colours all modules share, which are easier to tell apart. An app that sets only the first
  eight sees the shared ones from the ninth series on.
- The heatmap and a colour scale without own colours run from the first to the third of the four blues of the chart
  module's heatmap.
- A treemap's tile keeps its colour, and its text is light or dark, whichever reads on it. Before, light tiles were drawn
  darker. For one text colour on all tiles, set `--psu-pivot-chart-tile-text`.
- The colours under **Colours** in a value's menu are new, with tones of their own for dark mode. A view with the former ones
  is drawn in the new ones.
- Excel: a colour scale has the light tones of the report, so black numbers read on them.
- The notice about missing saved views has the shared warning colour of light mode, in dark mode too.
- Bundles pivotkit-react 0.23.0; every change:
  [react](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.23.0/packages/pivotkit-react/CHANGELOG.md),
  [core](https://github.com/eizedev/pivotkit/blob/pivotkit-core%400.20.0/packages/pivotkit-core/CHANGELOG.md).

### Fixed

- Excel: the middle colour of a scale of three stands halfway between the smallest and the largest value, as in the
  report. It stood at the median before.
- Treemap: a line break in a name is a space on its tile. It took the value's place before.

## [0.21.1] - 2026-12-30

### Security

- A treemap of data with very long names no longer keeps the page busy for many seconds
  ([GHSA-hw4h-5vvh-pppc](https://github.com/eizedev/pivotkit/security/advisories/GHSA-hw4h-5vvh-pppc)).
    - Who is affected: 0.21.0 and earlier, when a reader opens a treemap of such data.
    - What to do: update. If your app uses pivotkit-cli or pivotkit-server, run their `npm install --global` command again.
      It installs `pivotkit-core` 0.18.1, which has the fix. The container image of pivotkit-server up to 0.15.0 does not have it.

### Changed

- `-Labels` has new texts for a filter whose list is cut at the item limit. An app with a language of its own adds them;
  until then they show in the language of `-Locale`: `partialList`, `searchListed`, `listedCount`, `scopeAll`,
  `unlistedOut` and `picksFull`.
- **Show table** or **Show chart** stands in place of the result also on a tablet and in a wide report, when zones that
  a reader or `-Zones Open` opened leave it too little room at a fixed height. It folds the zones ([pivotkit#1853](https://github.com/eizedev/pivotkit/issues/1853)).
- On a touch screen, the open zones stand in one column up to a wider report, such as on a tablet in landscape, and can be
  taller. Field names have more room there, the table has less
  ([pivotkit#1860](https://github.com/eizedev/pivotkit/issues/1860), [pivotkit#1866](https://github.com/eizedev/pivotkit/issues/1866)).
- Bundles pivotkit-react 0.21.1; every change:
  [react](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.21.1/packages/pivotkit-react/CHANGELOG.md),
  [core](https://github.com/eizedev/pivotkit/blob/pivotkit-core%400.18.1/packages/pivotkit-core/CHANGELOG.md).

### Fixed

- Unticking or ticking a value in a filter list that is cut at the item limit keeps what the filter says of the values
  beyond it. Before, a left-out value could come back and change the totals ([pivotkit#1840](https://github.com/eizedev/pivotkit/issues/1840)).
- When a field has more values than the filter can list, the menus say so. They hide **Only** and disable
  **Select none**, and the field's chip says **Filtered** without a count ([pivotkit#1836](https://github.com/eizedev/pivotkit/issues/1836)).
- The field's chip and its menu name a saved rule on blank items, and the filter menu can remove it
  ([pivotkit#1901](https://github.com/eizedev/pivotkit/issues/1901), [pivotkit#1850](https://github.com/eizedev/pivotkit/issues/1850)).
- A report with a template store no longer fails now and then when several readers are the first to open it at once
  ([#718](https://github.com/eizedev/powershell-universal-components/issues/718)).

## [0.21.0] - 2026-12-30

### Security

- A view with very long lists, or data with a very long column name, no longer keeps the page busy for many seconds
  ([GHSA-r64w-5r7h-rfjv](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv),
  [GHSA-w7qv-76v5-wjqp](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp)).
    - Who is affected: 0.20.0 and earlier, when a reader opens such a view, also one from a link, or loads such data.
    - What to do: update. If your app uses pivotkit-cli or pivotkit-server, update pivotkit-cli to 0.13.0 or later
      and pivotkit-server to 0.14.0 or later.

### Added

- The help answers how to find a field, move it to another zone and remove it ([pivotkit#1174](https://github.com/eizedev/pivotkit/issues/1174)).
- After an Excel export a note says how many cells were cut to Excel's 32,767 characters. A CSV file has the whole text.
- The preview of a workbook says when all formulas of a sheet are saved as 0. `-OnDataLoad` gets the note
  `FORMULAS_ALL_ZERO`.

### Changed

- **Breaking:** the module supports PowerShell Universal 2026.3 and 2027.1, no longer 2026.2
  ([compatibility](https://powershell-universal-components.eize.dev/compatibility/#psu)).
    - Who is affected: a server with PowerShell Universal 2026.2. The module still loads there, but nobody tests it.
    - What to do: update PowerShell Universal to 2026.3 or later. Version 0.20.0 of this module gets no more fixes.
- **Breaking:** with a store of the app (`New-UDPivotTemplateStore`), a reader sees a refusal only when the store, or a
  function it calls, throws a text. Every other error goes to the app's log
  ([docs](https://powershell-universal-components.eize.dev/pivot/stores/)).
    - Who is affected: a store whose script blocks throw an exception object, such as
      `throw [InvalidOperationException]::new('Not on weekends.')` or `throw $_.Exception`. The reader now sees a general
      text.
    - What to do: throw the text itself: `throw 'Not on weekends.'`. In a `catch`, `throw` alone passes a text on.
- The Export menu is shorter: **CSV**, **Chart** and **All rows** open their entries, and **Print or save as PDF** stands
  under Download ([docs](https://powershell-universal-components.eize.dev/pivot/readers/#csv-twice)).
- `-Labels` has new texts. An app with a language of its own adds them; until then they show in the language of `-Locale`:
  `exportChart`, `exportAllRows`, `exportCsvKinds`, `exportChartKinds`, `settingInfo.exportPng`, `settingInfo.exportSvg`,
  `showTable`, `showChart`, `cellsCut`, `anchorDayHidden`, `core.listMore`, `dataImport.markInHeader` and
  `dataImport.notes.FORMULAS_ALL_ZERO`. `exportCsv` now names the entry **CSV** that opens the others;
  `exportCsvForExcel` and `exportCsvUnchanged` stand inside it, `exportPng` and `exportSvg` inside **Chart**.
- On a phone, open zones scroll when they leave too little room, and **Show table** or **Show chart** folds them. The
  tabs stay in reach ([docs](https://powershell-universal-components.eize.dev/pivot/readers/#size-and-layout), [pivotkit#1851](https://github.com/eizedev/pivotkit/issues/1851)).
- An empty report with a fixed height shows its first steps sooner where the zones stand in one column, as on a tablet
  or a phone: a zone without a field takes one line, and its hint, the picture and the tip about dragging are left out.
  The same goes for zones that a reader or `-Zones Open` opens there.
- German menus, notes and help give instructions in one form: "„CSV“ wählen" ([pivotkit#849](https://github.com/eizedev/pivotkit/issues/849)).
- In the dark theme the report stands on the grey of PSU's cards instead of a near black, with lines to match. Colours
  an app sets stay.
- Bundles pivotkit-react 0.21.0; every change:
  [react](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.21.0/packages/pivotkit-react/CHANGELOG.md),
  [core](https://github.com/eizedev/pivotkit/blob/pivotkit-core%400.18.0/packages/pivotkit-core/CHANGELOG.md),
  [xlsx](https://github.com/eizedev/pivotkit/blob/pivotkit-xlsx%400.15.0/packages/pivotkit-xlsx/CHANGELOG.md),
  [report](https://github.com/eizedev/pivotkit/blob/pivotkit-report%400.14.0/packages/pivotkit-report/CHANGELOG.md).

### Fixed

- A click on a slice of a pie or donut filters the category clicked, also when the chart leaves out empty totals or
  groups small slices ([pivotkit#1773](https://github.com/eizedev/pivotkit/issues/1773)).
- **Add to Filters** keeps an untouched selection and further name rules ([pivotkit#1838](https://github.com/eizedev/pivotkit/issues/1838), [pivotkit#1839](https://github.com/eizedev/pivotkit/issues/1839)).
- Labels of treemap tiles, reference lines and high and low points are measured in the chart's font, so more of them fit
  ([pivotkit#955](https://github.com/eizedev/pivotkit/issues/955)).
- After a field is removed or dropped on the field list, the keyboard focus moves to the next field or the empty zone
  ([pivotkit#1402](https://github.com/eizedev/pivotkit/issues/1402), [pivotkit#1552](https://github.com/eizedev/pivotkit/issues/1552)).
- Error texts show names of views, fields and columns and answers of pivotkit-server with `‹` and `›` in place of angle
  brackets.
- `Get-UDPivotSource` and `Invoke-UDPivotReport -AsLink` no longer fail when the server sends a count that is no number:
  `Rows` and `DataMaxBytes` stay empty.
- An empty text thrown by a store of the app no longer counts as a save that worked.

## [0.20.0] - 2026-12-24

### Security

- The calls of two readers to a store of `New-UDPivotTemplateStore` no longer mix their variables: a reader could see
  another reader's own view, or a view could be saved under another reader
  ([GHSA-4j7f-jcpw-3j48](https://github.com/eizedev/powershell-universal-components/security/advisories/GHSA-4j7f-jcpw-3j48)).
    - Who is affected: 0.19.0 and earlier, where several readers use such a store at the same time. Not affected:
      `-TemplateStore Browser`, `New-UDPivotFileTemplateStore`, and reports without a template store.
    - What to do: update, then look through the stored views of each user for views that are not theirs.

### Added

- `-LoadTimeoutSec` of `New-UDPivotTemplateStore` and `New-UDPivotFileTemplateStore`: how long a report waits for its
  saved views, 10 seconds by default
  ([docs](https://powershell-universal-components.eize.dev/pivot/templates/#while-the-views-of-a-store-load)).

### Changed

- **Breaking:** the module needs PowerShell 7.6 or later, before 7.4. PowerShell 7.4 and 7.5
  have had no support from Microsoft since 2026-11-10 ([docs](https://powershell-universal-components.eize.dev/compatibility/#lowest-versions)).
    - Who is affected: an app in a PSU environment with PowerShell 7.4 or 7.5. The module does not load there.
    - What to do: read `$PSVersionTable.PSVersion` in the app's environment. If it is lower than 7.6, choose or
      install an environment with 7.6 or later before you update.
- A report with a store on the server opens at once and loads the saved views afterwards: a slow store held up the whole
  page. If they are not there after 10 seconds, a line above the report says so and offers to try again, and the app's
  log has a warning
  ([docs](https://powershell-universal-components.eize.dev/pivot/templates/#while-the-views-of-a-store-load)).
- **Breaking:** the saved views of a store are listed for the signed-in user, as they already were saved, no longer for
  `-UserName` and `-Roles`, and the object `New-UDPivotReport` returns does not hold them
  ([docs](https://powershell-universal-components.eize.dev/pivot/roles/#user-and-roles-of-the-page)).
    - Who is affected: an app that passes a `-UserName` or `-Roles` other than the signed-in user's, for example to show a
      colleague's views, and a script that reads stored views from `templates` of the object `New-UDPivotReport` returns.
    - What to do: leave the two parameters at the page's `$User` and `$Roles`. The views of `-Templates` and
      `-TemplatePath` are still in `templates`; read stored views from your storage.
- A store made with `New-UDPivotTemplateStore` runs one call at a time. A save waits up to 15 seconds for its turn, then
  it fails with a text that says so. With a slow storage and many reports opened at once, some may need **Try again**
  ([docs](https://powershell-universal-components.eize.dev/pivot/stores/#on-your-own-storage-new-udpivottemplatestore)).

### Fixed

- The help example of `New-UDPivotTemplateStore` and the Valkey example failed as soon as a view was stored: a script
  block needs `foreach` instead of `Where-Object { }` or `ForEach-Object { }`
  ([docs](https://powershell-universal-components.eize.dev/pivot/stores/#on-your-own-storage-new-udpivottemplatestore)).
- Saving, publishing or deleting a view in a tab PSU no longer knows shows an error; it reported success though
  nothing happened
  ([docs](https://powershell-universal-components.eize.dev/pivot/saved-view/#when-psu-forgets-an-open-page)).

## [0.19.0] - 2026-12-23

### Security

- CSV for Excel guards a formula inside a text too, as in `Meet;=2+3`: it ran where a spreadsheet split
  the file at another separator ([what is guarded](https://pivotkit.eize.dev/security/#exports)).
    - Who is affected: 0.18.1 and earlier, where the data holds text from strangers, and a program that
      reads this file: in a file with `,` it now finds `Meet;'=2+3`.
    - What to do: update. If your app uses them, update pivotkit-cli to 0.12.0 or later and
      pivotkit-server to 0.13.0 or later. For a program, take **CSV, unchanged**, which has no guard, and
      from `Invoke-UDPivotReport` `-Format json`.
- A small crafted Excel file is refused with an error; it could block the reader's browser tab or use up its
  memory ([limits](https://powershell-universal-components.eize.dev/pivot/import/#limits)).
    - Who is affected: 0.4.0 to 0.18.1 with `-AllowImport`, when a reader loads such a file. The PSU server
      does not read it, and no data is disclosed or changed.
    - What to do: update. Until then leave out `-AllowImport`, or load Excel files from sources you trust only.
- A report with more than 25,000,000 characters of List Unique values, or an export with more than 300,000,000,
  is refused ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
    - Who is affected: 0.18.1 and earlier. A view, also one from a link, could use up the memory of the
      reader's browser, and with `Invoke-UDPivotReport` that of the PSU server or the pivotkit-server.
      No data is disclosed or changed.
    - What to do: update. If your app uses them, update pivotkit-cli to 0.12.0 or later and
      pivotkit-server to 0.13.0 or later. Until then set `-NoAddressBar` and open views only from people
      you trust. Where a report of yours is refused, take a field off.

### Added

- `-NoUnchangedCsv` leaves the new "CSV, unchanged" out of Export, Source data and the drill-down
  ([docs](https://powershell-universal-components.eize.dev/pivot/readers/#csv-twice), [#528](https://github.com/eizedev/powershell-universal-components/issues/528)).
- **Calendar order, reversed** in a month or day field's menu; `Invoke-UDPivotReport` needs
  pivotkit-cli 0.12.0 or pivotkit-server 0.13.0 ([pivotkit#1410](https://github.com/eizedev/pivotkit/issues/1410)).
- `-ImportLimit` takes `repeatedText`: characters a workbook's cells add by naming a text again
  ([docs](https://powershell-universal-components.eize.dev/pivot/import/#limits)).
- The preview of a workbook counts formulas saved without a result, which are empty. `-OnDataLoad` gets
  the note `FORMULAS_WITHOUT_VALUE`.

### Changed

- **Breaking:** Export, Source data and the drill-down also offer "CSV, unchanged", without the `'` against
  formulas that "CSV for Excel" has ([docs](https://powershell-universal-components.eize.dev/pivot/readers/#csv-twice)).
    - Who is affected: an app whose data holds text from strangers, such as a ticket's subject, or whose
      readers open every CSV in a spreadsheet.
    - What to do: set `-NoUnchangedCsv`.
- **Breaking:** a number item in headings, filter lists, charts and exports has the decimal mark of `-Locale`:
  `1,5` in German, not `1.5` ([pivotkit#1481](https://github.com/eizedev/pivotkit/issues/1481)).
    - Who is affected: an app with a `-Locale` that writes a decimal comma and a script that reads such
      items, or the lists of List Unique, from a CSV, JSON or HTML export. Saved views keep working.
    - What to do: read the item with the comma and split such a list at `;`, or set the view's
      `formatting.locale` to `en-US`, which writes every number and date the English way.
- **Breaking:** Source data's CSV for Excel, `<name>-data.csv`, has the separator and decimal mark of `-Locale`,
  and a space between date and time ([docs](https://powershell-universal-components.eize.dev/pivot/readers/#csv-twice)).
    - Who is affected: a program that reads this file, where `-Locale` writes a decimal comma or the data
      has times.
    - What to do: take **All rows as CSV, unchanged** (`<name>-data-unchanged.csv`), which has `,`, `.` and
      `T` in every language, or the JSON.
- **Breaking:** `-Labels`: each CSV label is now two, `dataImport.notes.ERROR_CELLS` has no plural forms any more,
  and there are new texts ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#pivot)).
    - Who is affected: an app whose `-Labels` set `exportCsv`, `exportDataCsv`, `drillCsv` or
      `dataImport.notes.ERROR_CELLS`, or give the report a language of its own.
    - What to do: set `exportCsvForExcel` and `exportCsvUnchanged`, and the same for the other two; write
      `ERROR_CELLS` as one text with `{count}`; translate the
      [new texts](https://pivotkit.eize.dev/reference/localisation/). Until then the built-in text of
      `-Locale` shows. With `-NoUnchangedCsv` the old CSV labels still name the one entry.
- **Breaking:** `-ChartOptions` takes colours, fonts, `cursor` and tooltip settings only as plain CSS, and no
  `tooltip` text on a data item ([the rules](https://pivotkit.eize.dev/concepts/charts/#chartoptions-for-developers)).
    - Why: some of these texts could reach the page as markup or CSS.
    - Who is affected: an app that passes such settings in `-ChartOptions`.
    - What to do: look at the chart and the browser's console, which names what was left out.
- **Breaking:** `-AllowImport` refuses more Excel workbooks that break the file format, instead of reading a
  value wrong ([pivotkit](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-18)).
    - Who is affected: readers who load workbooks that a program other than Excel wrote.
    - What to do: try one workbook of each program. Open a refused one in Excel and save it, or correct
      the program.
- Bundles pivotkit-react 0.19.0 ([#528](https://github.com/eizedev/powershell-universal-components/issues/528)); every change:
  [react](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.19.0/packages/pivotkit-react/CHANGELOG.md),
  [core](https://github.com/eizedev/pivotkit/blob/pivotkit-core%400.16.0/packages/pivotkit-core/CHANGELOG.md),
  [xlsx](https://github.com/eizedev/pivotkit/blob/pivotkit-xlsx%400.13.0/packages/pivotkit-xlsx/CHANGELOG.md),
  [report](https://github.com/eizedev/pivotkit/blob/pivotkit-report%400.12.0/packages/pivotkit-report/CHANGELOG.md).
- After loading a file or pasted data, a bar says what was loaded, with **Show fields** and **Undo**; it
  replaces the short note ([pivotkit#1467](https://github.com/eizedev/pivotkit/issues/1467)).
- The HTML report's chart is dark on a dark screen, as its table; paper stays light
  ([pivotkit#988](https://github.com/eizedev/pivotkit/issues/988)).
- A saved view on another sheet of a loaded workbook waits for **Load data** when that sheet has formulas
  without a saved result.
- A workbook's negative durations and dates after 9999 load as empty cells, counted in the preview's note
  `ERROR_CELLS`.
- Content of a workbook for some versions of Excel only is left out, with the new note
  `CELLS_LEFT_OUT` where a cell lacks some.
- `Invoke-UDPivotReport -Template` with pivotkit-cli 0.12.0: set brand colours for the dark chart too, and
  some unusual templates are refused ([pivotkit](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-18)).
- The note on a file over a limit tells the reader to ask the people who run the application.

### Fixed

- The import preview names a file's separator in the report's language
  ([pivotkit#940](https://github.com/eizedev/pivotkit/issues/940)).
- The details of a printed report are as large as its table ([pivotkit#1492](https://github.com/eizedev/pivotkit/issues/1492)).
- Workbooks written by SheetJS load, and ISO dates no longer shift by the machine's time zone
  ([pivotkit#1556](https://github.com/eizedev/pivotkit/issues/1556), [pivotkit#1557](https://github.com/eizedev/pivotkit/issues/1557)).
- The page stays responsive while a long workbook is read, and Cancel works then
  ([pivotkit#161](https://github.com/eizedev/pivotkit/issues/161)).
- Dates are right in a workbook with `date1904="true"`, which were 1,462 days early, and in the formats `yyyymmdd`
  and `hhmm`, which loaded as numbers.
- A number such as `1,5e+21` in a loaded file is a number, not text.
- A CSV of one column has a value such as `1,5` in quotes, so that programs do not split it.
- The Excel export keeps a text such as `id_x0041_b`, which Excel showed as `idAb`
  ([pivotkit#1558](https://github.com/eizedev/pivotkit/issues/1558)).
- **Back to original data** brings back the view from before, also after more than three loads in a row.
- A screen reader hears the sheet's name on Delete and Publish of a saved view
  ([pivotkit#1472](https://github.com/eizedev/pivotkit/issues/1472)).

## [0.18.1] - 2026-12-16

### Added

- New `-Labels` keys `resultFailedHintUndo`, `resultFailedHintStartOver`, `resultFailedHintNone`:
  set them if you override `resultFailedHint` ([pivotkit#1450](https://github.com/eizedev/pivotkit/issues/1450)).

### Changed

- Bundles pivotkit-react 0.18.1
  ([#502](https://github.com/eizedev/powershell-universal-components/issues/502)); the
  [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.18.1/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- Greyed-out entries in Export and chart types have `aria-disabled="true"` and `pk-disabled`, not
  `disabled`; `toBeDisabled()` covers both ([pivotkit#1117](https://github.com/eizedev/pivotkit/issues/1117)).

### Fixed

- The note of a result that fails to show offers Start over only where it does something
  ([pivotkit#1450](https://github.com/eizedev/pivotkit/issues/1450)).
- A greyed-out entry in Export or the chart types keeps the keyboard focus, so the arrow keys and a
  screen reader reach its reason ([pivotkit#1117](https://github.com/eizedev/pivotkit/issues/1117)).
- In **Views**, a saved view's sheet stands on a line under its name instead of squeezing a long name
  ([pivotkit#1466](https://github.com/eizedev/pivotkit/issues/1466)).

## [0.18.0] - 2026-12-15

### Added

- `-LoadingIndicator` shows the app's own loading indicator, such as `{ New-UDProgress -Circular }`,
  instead of the grey skeleton ([#482](https://github.com/eizedev/powershell-universal-components/issues/482), [pivotkit#1281](https://github.com/eizedev/pivotkit/issues/1281)).
- New `-Labels` keys `resultFailed` and `resultFailedHint` follow `-Locale` until set
  ([pivotkit#853](https://github.com/eizedev/pivotkit/issues/853)).

### Changed

- **Breaking:** a `-FileName` that ends with the exported format's extension gets it once:
  `sales.csv` as CSV, not `sales.csv.csv` ([pivotkit#1420](https://github.com/eizedev/pivotkit/issues/1420)).
    - Who is affected: an app that passes `-FileName` with a format's extension, such as `sales.csv`,
      and relies on the doubled name; from Excel it stays `sales.csv.xlsx`.
    - What to do: pass the name without the extension, as `-FileName` asks.
- Bundles pivotkit-react 0.18.0, pivotkit-core 0.15.1, pivotkit-report 0.11.2 and pivotkit-xlsx 0.12.1; the
  [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.18.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- In **Show me**, the ring of the control a menu opened from is pale and dashed: only the control to
  click has a strong ring ([#485](https://github.com/eizedev/powershell-universal-components/issues/485), [pivotkit#1426](https://github.com/eizedev/pivotkit/issues/1426)).
- The admin panel and the notices above the report take their spacing from tokens that repeat pivotkit's spacing scale;
  nothing looks different ([#446](https://github.com/eizedev/powershell-universal-components/issues/446)).
- Undo and Redo show only their icons where that keeps the toolbar on one line; find them by their
  accessible name ([pivotkit#1429](https://github.com/eizedev/pivotkit/issues/1429)).

### Fixed

- An error while the table or the chart renders shows "This result could not be shown." in their place;
  the rest of the report keeps working ([pivotkit#853](https://github.com/eizedev/pivotkit/issues/853)).
- A control **Show me** marks shows the keyboard focus inside the guide's ring ([pivotkit#1426](https://github.com/eizedev/pivotkit/issues/1426)).
- A status note that times out while one of its buttons has the focus hands the focus to the report
  ([pivotkit#1284](https://github.com/eizedev/pivotkit/issues/1284)).

## [0.17.1] - 2026-12-14

### Added

- New `-Labels` keys `atStartView` and `noViewLoaded` follow `-Locale` until set
  ([#437](https://github.com/eizedev/powershell-universal-components/issues/437)).

### Changed

- Bundles pivotkit-react 0.17.1 and pivotkit-report 0.11.1
  ([#437](https://github.com/eizedev/powershell-universal-components/issues/437)); the
  [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.17.1/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- Tested with pivotkit-server 0.11.1, where `-DataName 'sales.csv'` as CSV gives the `FileName`
  `sales.csv`, not `sales.csv.csv` ([pivotkit#1417](https://github.com/eizedev/pivotkit/issues/1417)).

### Fixed

- Start over, Data and Views keep their menus in **More**: each is a row with its state that opens
  its own level ([pivotkit#1414](https://github.com/eizedev/pivotkit/issues/1414)).
- The toolbar keeps Export, More and the help's "?" at its right end once Views, Start over and Data
  are in More ([pivotkit#1413](https://github.com/eizedev/pivotkit/issues/1413)).
- In a long table the status line keeps the label of the focused row when the table scrolls
  ([pivotkit#632](https://github.com/eizedev/pivotkit/issues/632)).
- The control **Show me** marks shows one ring when it has the keyboard focus, not two
  ([pivotkit#1200](https://github.com/eizedev/pivotkit/issues/1200)).

## [0.17.0] - 2026-12-13

### Added

- On a touch screen the Fields drawer says that a long press drags a field
  ([pivotkit#1291](https://github.com/eizedev/pivotkit/issues/1291)).
- New `-Labels` keys `fieldsTouchHint`, `filterKept`, `filterKeptAll`, `chartFailed`, `sortCalendar`
  and `stateCalendar` follow `-Locale` until set
  ([#430](https://github.com/eizedev/powershell-universal-components/issues/430)).

### Changed

- Bundles pivotkit-react 0.17.0, pivotkit-core 0.15.0, pivotkit-report 0.11.0 and pivotkit-xlsx
  0.12.0 ([#430](https://github.com/eizedev/powershell-universal-components/issues/430)); the
  [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.17.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- **Breaking:** a text field of month or day names, such as "Jan" to "Jun", is in calendar order until
  a view sorts it ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#pivot),
  [pivotkit#1297](https://github.com/eizedev/pivotkit/issues/1297)).
    - Who is affected: a view without a sort and without an `Order` for such a field
      ([which fields](https://powershell-universal-components.eize.dev/pivot/views/#order-of-items)), in the report, its Excel
      and HTML exports and saved views; and the files of `Invoke-UDPivotReport`, which follow the
      version of pivotkit-cli or pivotkit-server.
    - What to do: to keep A to Z, add `sort = @(@{ field = 'Month'; by = 'label' })` to the view;
      for the same order in those files, update pivotkit-cli or pivotkit-server to 0.11.0 with it.
      pivotkit-server 0.11.0 also keeps the dots of `-DataName` in file names: set `-Title` to name
      the file ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#pivot)).
- Turning on Top N for a field without a sort now sorts the kept items by value, largest first; the
  view then holds a sort entry ([pivotkit#1298](https://github.com/eizedev/pivotkit/issues/1298)).
- A chip in Filters names what it keeps, such as "Year: 2025", "Country: 4 of 15" or "Year: all"
  ([pivotkit#1299](https://github.com/eizedev/pivotkit/issues/1299)).

### Removed

- **Breaking:** listing a template store no longer renames views that Pivot 0.1.0 saved under its
  file names ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#pivot),
  [#333](https://github.com/eizedev/powershell-universal-components/issues/333)).
    - Who is affected: an app with `New-UDPivotTemplateStore` whose `-Get` returns only the view file
      text, with such views that no report listed under Pivot 0.15 or 0.16. A save of such a view adds
      a second entry, and a delete leaves the old one.
    - What to do: before this update, update to Pivot 0.15 or 0.16 and load one report that uses the
      store; each reader's own views move when that reader loads one.

### Fixed

- Download view names the file after a loaded file without its extension: `quarter.csv` gives
  `quarter.pivotkit.json` ([pivotkit#1389](https://github.com/eizedev/pivotkit/issues/1389)).
- On a touch screen a tap just left of a field's drag handle in the field list reaches it
  ([pivotkit#1291](https://github.com/eizedev/pivotkit/issues/1291)).
- In a short window the zones no longer fold right after a drop, only once the pointer and focus
  have left them ([pivotkit#1289](https://github.com/eizedev/pivotkit/issues/1289)).
- On a phone, a field dragged from the Fields drawer lands in the zone the finger aims at; the page
  no longer scrolls under it ([pivotkit#1290](https://github.com/eizedev/pivotkit/issues/1290)).
- A screen reader hears the newest note once, from a status or alert region of its own beside the
  note ([pivotkit#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- A chip dropped in another zone keeps the focus instead of losing it to the page
  ([pivotkit#1288](https://github.com/eizedev/pivotkit/issues/1288)).
- At medium width the report no longer moves by 4 px when it finishes loading
  ([pivotkit#1268](https://github.com/eizedev/pivotkit/issues/1268)).

## [0.16.0] - 2026-12-11

### Added

- `-OnDataLoad`: `$EventData.pasted` is `$true` when the reader pasted the data and `$false` for a
  file or the app's data, so an app tells pasted data from a file without matching its name, which
  follows the reader's language
  ([#340](https://github.com/eizedev/powershell-universal-components/issues/340)).

### Changed

- The report bundles pivotkit-react 0.16.0; pivotkit-core 0.14.0, pivotkit-report 0.10.0 and
  pivotkit-xlsx 0.11.0 stay. What readers see:
    - Dragging a field no longer makes the browser report "ResizeObserver loop completed with
      undelivered notifications". PSU mounts the report with React 18's legacy `ReactDOM.render`,
      where each drag raised it ([pivotkit#1130](https://github.com/eizedev/pivotkit/issues/1130)).
    - Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y (Cmd on a Mac) work again after a click on **Undo** or
      **Redo** that takes its last step, and after a click on a status note's **Undo** or **×**
      ([pivotkit#1274](https://github.com/eizedev/pivotkit/issues/1274)).
    - A dropped field moves to its new place at the speed of the report's other animations.

  Drag and drop runs on `@dnd-kit/dom` 0.5.3, the maintained successor of `@dnd-kit/core` and
  `@dnd-kit/sortable`. Dragging works as before, by mouse, touch and keyboard. Its code is in the
  module's one bundle, as PSU requires, and runs only when a pointer or the focus first reaches a
  field, chip or header. Once it has run, it keeps an empty `touchmove` listener on the window for
  the life of the page ([drag and drop and the host page](https://pivotkit.eize.dev/reference/react-layout/#drag-and-drop-and-the-host-page)).
  The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.16.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.

## [0.15.0] - 2026-12-10

### Changed

- The report bundles pivotkit-react 0.15.0, pivotkit-core 0.14.0, pivotkit-xlsx 0.11.0 and
  pivotkit-report 0.10.0 (only its range of pivotkit-core changed). What readers see:
    - With `-AllowImport`, readers also load data by pasting: Ctrl+V (⌘V on a Mac) on the report, or
      **Data**, **Paste data…**. Cells copied in Excel, Google Sheets or LibreOffice, lines of a CSV
      or text file and a JSON list open the same preview as a file, as "Pasted data" ("Eingefügte
      Daten"). A view or a link pasted on the report loads nothing and says to open it under Views.
      The empty report, the help's keyboard shortcuts and the Data menu say so, in German with
      "Strg+V" and "Strg+Z". `-OnDataLoad` reports pasted data as a file of that name.
    - The Data button's dot reads "Your own data" ("Eigene Daten") instead of "Data from a file".
    - Where the folded line beside **Fields in the report** would be cut, such as on a phone, it
      shows how many fields are placed ("4 fields"); the whole list is its tooltip.
    - The innermost field in Rows shows its sort by a value on its own name in the table's header,
      as every other field does.
    - The number format **Compact** (German **Kompakt**) has no example in its name; the example
      beside it is in the millions ("1.2M", "1,2 Mio.").
    - A loaded file keeps its first row as the header when one wide row follows it; a JSON file's
      empty object `{}` is a blank cell. **Learn more** of a field description tells a screen reader
      that it opens a new tab.

  New keys of `-Labels`: `ctrlKey`, `emptyPaste`, `layoutCount` (with plural forms) and `newTab`,
  the paste texts of the import under `dataImport` and the help's shortcut text `shortcuts.paste`;
  `dataLoaded` and the format name `compact` have new default texts. `-OnDataLoad` can name the new
  note `JSON_KEYS_MERGED`. An app that writes the report's texts in a
  language of its own with `-Labels` shows these in English or German after `-Locale` until it sets
  them; no key was removed. The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.15.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- The PowerShell Gallery links the docs: the project link (`ProjectUri`) is the module's page on
  the docs site, no longer the repository, and the description names it in its first sentence
  ([#200](https://github.com/eizedev/powershell-universal-components/issues/200)).

### Deprecated

- Views that Pivot 0.1.0 saved in a template store, under its file names (`<name>-<hash>.pivotkit.json`
  with a hash of the name in lower case): 0.17.0 stops reading these names
  ([#333](https://github.com/eizedev/powershell-universal-components/issues/333)). Listing a store now
  renames such a view to the file name of this version, with a warning in the app's log that names
  both files; when a view is stored under the new name already, both are kept and the warning says so
  ([#332](https://github.com/eizedev/powershell-universal-components/issues/332)).
    - A custom store gets the new file through `-Save` and loses the old one through `-Delete`, also
      for shared views, on any reader's page load.
    - A reader's own views are renamed when that reader opens a report. Before you update to 0.17.0,
      open each report that uses a template store once, and have its readers open it.

## [0.14.0] - 2026-12-08

### Added

- `-HelpLink` sets the help's link **Documentation** below its list: `Off`, an address, or
  `@{ Url = '…'; Text = '…' }` with a text of your own, one text or `@{ en = '…'; de = '…' }`.
  `-Help Off` with `-HelpLink` is an error, as with `-HelpDocs`
  ([#319](https://github.com/eizedev/powershell-universal-components/issues/319)).

### Changed

- The report bundles pivotkit-react 0.14.0; pivotkit-core 0.13.0, pivotkit-report 0.9.0 and
  pivotkit-xlsx 0.10.0 stay. What readers see:
    - The help's list ends with a link **Documentation** below **All questions**, in German
      **Dokumentation (Englisch)** where it goes to pivotkit's docs. Without `-HelpLink` it follows
      `-HelpDocs`: a base address is where it goes, `Off` or a hashtable leaves it out, and without
      `-HelpDocs` it goes to pivotkit's docs. A hashtable points the questions to your own pages, so
      the report adds no link to pivotkit's English docs there
      ([#319](https://github.com/eizedev/powershell-universal-components/issues/319)). In German,
      **Mehr in der Doku** of a question adds "(Englisch)" only where it goes to pivotkit's docs. A
      screen reader reads the links' text and "(opens in a new tab)", no longer the arrow after them.
    - A sort by a value has a mark of its own, bars beside the arrow, on the field's name in the
      table, its chip and its menu. The tooltip of a sorted name says the order and what the next
      click does. A sort by a value of an outer row field or of a column field shows on the name too,
      with `aria-sort="other"`.
    - A row label keeps its words whole while the first value column still fits beside it.
    - German texts name a zone after "Bereich": "Zum Bereich Werte hinzufügen", "In den Bereich
      Zeilen verschieben".
    - **Show me**'s card at a number stands above the table instead of over the numbers below it, and
      beside a menu it keeps clear of the toolbar and the zones.

  New keys of `-Labels`: `stateValueDesc`, `stateValueAsc`, `stateCustom`, `stateCustomDesc` and
  `headerSortedHint` for the sort texts, and `inZones` for a field in two or more zones. An app that
  writes the report's texts in a language of its own with `-Labels` shows these in English or German
  after `-Locale` until it sets them; no key was removed.

  pivotkit-react's two breaking changes to the help need nothing in an app: a question of
  `-HelpQuestions` has the test id `help-own-<id>` (no longer `help-<id>`; test ids are no public
  interface), and a `-HelpDocs` hashtable still leaves the built-in questions it does not name
  without a link. The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.14.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- The bundle adds its stylesheets with webpack's own CSS support instead of css-loader and style-loader.
  The page gets the same CSS rules; a bundle loaded a second time no longer adds them again, and two
  versions of the module on one page each keep their own ([#321](https://github.com/eizedev/powershell-universal-components/issues/321)).
- **Breaking:** an address of `-HelpDocs` or of a question's `Docs` that pivotkit-react 0.14.0 would
  leave out without a word is an error when the app starts: one that starts with `//`, holds a
  backslash, has a colon before its first `/` (`https:foo`, `a_b:c`) or is `https://`
  without a host ([pivotkit#1246](https://github.com/eizedev/pivotkit/pull/1246)). `-HelpLink`
  follows the same rule. Who is affected: apps with such an address. What to do: write it as
  `https://host/...` or as a path on the PSU server such as `/docs/pivot/`
  ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#older),
  [#319](https://github.com/eizedev/powershell-universal-components/issues/319)).

### Fixed

- The help of `-OnPublishTemplate`, the templates example and the pages Templates, Views, Roles,
  Stores and Readers name the menu entries as pivotkit-react shows them: "Publish … as a shared
  view", "Open view file…", the group Share this view, New, empty report under Start over, and the
  Export entries. A unit test now checks every bold label of the pivot pages against the installed
  pivotkit-react ([#316](https://github.com/eizedev/powershell-universal-components/issues/316)).

## [0.13.0] - 2026-12-02

### Added

- The help **How do I…?** of pivotkit: a button at the end of the toolbar with a searchable list of
  questions about the report, their steps and **Show me**, which walks the reader through them. It is
  on by default, in English and German after `-Locale`. `-Help More` keeps it in More only, `-Help Off`
  leaves it out. `-HelpTopics` picks the built-in questions, `-HelpQuestions` adds your own, also with
  Show me on an element of the page by its `-Id`, and `-HelpDocs` sets where "Read more in the docs"
  goes: `Off`, a base address or an address per question. "How do I save or share a view?" is left
  out unless `-HelpTopics` names `share`: it ends at a Copy link the report does not offer
  ([#283](https://github.com/eizedev/powershell-universal-components/issues/283)).
- Theme properties for the help and for Show me, with PSU's light and dark values:
  `--psu-pivot-help-button-text`, `-border` and `-bg`, `--psu-pivot-help-all-text` and
  `-count-bg`, `--psu-pivot-guide-ring`, `-width`, `-card-bg`, `-card-border`, `-card-text`, `-arrow`,
  `-origin`, `-origin-offset` and `-dim`; and `--psu-pivot-bar-inset`, a data bar's room from its
  cell's edges ([theme properties](https://powershell-universal-components.eize.dev/pivot/theme-properties/),
  [#283](https://github.com/eizedev/powershell-universal-components/issues/283),
  [#285](https://github.com/eizedev/powershell-universal-components/issues/285)).
- `New-UDPivotReport -Uri -Source -View 'by-region'` starts with the content of the view the server
  publishes under that name, and **Start over** goes back to it. The module reads it from
  pivotkit-server's `GET /sources/{id}/views/{name}` after the rows and keeps it per token for
  10 minutes. When the server gives no view (any answer but 401, or none),
  the report starts as before, with the view of a link or empty, and a warning in
  the app's log says why. Only a refused sign-in (401) shows the reader the sign-in message
  ([#284](https://github.com/eizedev/powershell-universal-components/issues/284)).
- `New-UDPivotReport -Uri -Source -Token` takes a script block that returns the token, such as
  `-Token { New-UDPivotUserToken ... }`. The module runs it on each read, so a `New-UDDynamic` that
  refreshes after the token's lifetime reads with a new token instead of asking the reader to sign in
  again. The block runs where `New-UDPivotReport` is called, with that place's `$User` and `$Secret:`,
  also when PSU runs the dynamic in another runspace than the page that wrote the block. After a 401
  for its token of `New-UDPivotUserToken` that has expired in between, it runs once more. A block
  that returns no token asks the reader to sign in, and an error of `New-UDPivotUserToken` in it tells
  the reader that the report is not set up for their sign-in
  ([#279](https://github.com/eizedev/powershell-universal-components/issues/279)).

### Changed

- The report runs on the packages of the pivotkit 0.13.0 release (pivotkit-core, pivotkit-report and
  pivotkit-xlsx) and bundles pivotkit-react 0.13.1: Show me continues on the reader's click under
  PSU's React root ([pivotkit#1190](https://github.com/eizedev/pivotkit/issues/1190),
  [#309](https://github.com/eizedev/powershell-universal-components/issues/309)). What readers see
  besides the help: **More** starts with the group Tips and help in place of Help; the HTML report and
  the page to print write relative date filters in plain English ("Date is this year", "Date is
  before the last 2 months") and their words in the report's language; data bars keep 3 px from
  their cell's edges; the menu search says how many more hits match; a date rule's text field shows
  its format. The
  [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md)
  has every change ([#285](https://github.com/eizedev/powershell-universal-components/issues/285)).
- **Breaking:** the `{count}` of `-Labels @{ searchMore = '…' }` is the number of the menu search's
  hits beyond the eight it shows, no longer the eight shown, and the text takes plural forms
  (`@{ one = '…'; other = '…' }`). Who is affected: apps whose own `searchMore` text names the hits
  shown. What to do: write it for the hits not shown, such as `'{count} more results'`
  ([upgrading](https://powershell-universal-components.eize.dev/upgrading/#older),
  [#285](https://github.com/eizedev/powershell-universal-components/issues/285)).

### Fixed

- A report of `New-UDPivotReport -Uri -Source` tells the reader that the service is busy, with the
  wait of `Retry-After` where the answer has one, for every 429 and 503 of the rows request and of
  the lookup of a link's parameters (`GET /sources`), also one without pivotkit-server's code from a
  proxy or from PSU. Before, several of them showed "The report could not be loaded". The error id
  is `PivotServerBusy`, as pivotkit-react reads these statuses. A 503 `SOURCE_UNAVAILABLE` stays
  `PivotServerError`, and so do all errors of `Get-UDPivotSource`, `Invoke-UDPivotReport` and
  `-AsLink`
  ([#277](https://github.com/eizedev/powershell-universal-components/issues/277),
  [#286](https://github.com/eizedev/powershell-universal-components/issues/286)).
- A 403 `INSUFFICIENT_SCOPE` of the lookup of a link's parameters names PSU's sign-in in the app's
  log, as the rows request does, not `-Scope`
  ([#286](https://github.com/eizedev/powershell-universal-components/issues/286)).
- The Sign-in page and the help of `New-UDPivotUserToken` agree on the lowest pivotkit-server
  version for its tokens, 0.3.0: the page names it, and the help links the page
  ([#269](https://github.com/eizedev/powershell-universal-components/issues/269)).
- The import worker of `-AllowImport` carries the module version in its file name
  (`import-worker.<version>.<hash>.js`). PSU finds a registered file by its name, and two installed
  versions built with the same pivotkit shared the worker's. After removing one of them, PSU
  answered 404 for the worker, and the report read files on the page instead. Versions up to
  0.12.1 still share the name among themselves
  ([#299](https://github.com/eizedev/powershell-universal-components/issues/299)).

## [0.12.1] - 2026-11-30

### Changed

- The report runs on pivotkit-core and pivotkit-react 0.12.1, pivotkit-report 0.8.1 and
  pivotkit-xlsx 0.9.1. The list of items of a filter rule, opened again right after the first rule
  was added, no longer closes at once. For dates before year 1 or after 9999, relative quick choices
  count whole days, and a comparison rule has a text field instead of a date picker. A long hit of
  a menu's search puts its path on a line below instead of running into it. On a phone, the sort
  mark in the table's header stays inside the field's zone, and in German the buttons beside the
  tabs Table and Chart no longer take a line of their own. The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.12.1/packages/pivotkit-react/CHANGELOG.md)
  has every change.

### Fixed

- A report of `New-UDPivotReport -Uri -Source` whose token from `New-UDPivotUserToken` the server
  refuses (401) before it expires tells the reader that it is not set up for their sign-in and to
  tell the operator. Before, it asked them to sign in again, which cannot help: such a 401 means the
  issuer's setup, a key or a clock does not fit. The module recognises its token by the token's own
  claims, so this holds wherever PSU runs the call, also in a `New-UDDynamic`, and for a copy of the
  token. An expired token still asks to sign in again. The operator's warning keeps the server's
  answer
  ([#262](https://github.com/eizedev/powershell-universal-components/issues/262),
  [#274](https://github.com/eizedev/powershell-universal-components/issues/274)).
- `New-UDPivotUserToken` says which of three causes its `PivotKeyInvalid` has: `-PrivateKey` is empty
  (a secret stored with `Get-Content` is an object, and `$Secret:` is then empty), it is not a string
  or SecureString (with its type), or its text is no Ed25519 private key. Before, an empty or
  wrong-typed secret read like a fault in the key
  ([#264](https://github.com/eizedev/powershell-universal-components/issues/264)).
- The examples on the Rows from a server page used the scope `pivotkit` where the setup expects
  `pivotkit:rest`, in `rest.requiredScopes` and in `New-UDPivotUserToken -Scope`. If you copied them
  from the 0.12.0 docs, check that your server's configuration and your tokens use the same scope.
  The Sign-in page no longer says that `rest.requiredScopes` applies to PSU's tokens: it applies to
  OAuth tokens only
  ([#265](https://github.com/eizedev/powershell-universal-components/pull/265)).
- The help of `New-UDPivotReport -Token` and the docs say to sign a token of `New-UDPivotUserToken`
  on each render, inside the `New-UDDynamic` that reads the rows where there is one, and never to keep
  it in `$Session:` or `$Cache:`: a stored token expires, and readers then see "Sign in again"
  ([#272](https://github.com/eizedev/powershell-universal-components/issues/272),
  [#274](https://github.com/eizedev/powershell-universal-components/issues/274)).

## [0.12.0] - 2026-11-29

### Added

- Theme properties for a treemap's labels: `--psu-pivot-chart-tile-text`, `-chart-tile-contrast`,
  `-chart-tile-size`, `-chart-tile-weight` and `-chart-tile-padding`, listed on the Theme properties
  page. Without them the report keeps pivotkit's values: white labels, 4.6:1, the chart's text size,
  `--psu-pivot-weight-strong` and `8px`
  ([#256](https://github.com/eizedev/powershell-universal-components/issues/256)).
- `New-UDPivotUserToken` signs a short-lived pivotkit token for the user signed in to PSU (`$User`),
  so `Invoke-UDPivotReport -Engine Rest` and `Get-UDPivotSource` call a pivotkit-server as that
  person without a static token or an OAuth client. Opt-in: the token is an Ed25519 JWT that the
  server accepts only when its operator added PSU's public key as an issuer
  (`auth.externalIssuers`, pivotkit-server 0.3.0 or later); PSU keeps the private key as a secret.
  `-Scope` is required, so a token never gets every scope of the issuer by default; `-ProfileName`
  and `-Minutes` (default 5) set the other claims. `New-UDPivotReport -Uri -Source` takes such a
  token as `-Token` too, for the rows of a source without OpenID Connect. The function verifies each
  signature before it returns the token. Its refusals have the error ids `PivotKeyInvalid`,
  `PivotUserNameRefused`, `PivotTokenTooLong` and `PivotSignerFailed`. The Sign-in page has the steps
  ([#131](https://github.com/eizedev/powershell-universal-components/issues/131)).

### Changed

- The report runs on pivotkit-core and pivotkit-react 0.12.0, pivotkit-report 0.8.0 and
  pivotkit-xlsx 0.9.0. A treemap's labels are white at each tile's top left, as in ECharts, and a
  tile too pale for them is drawn darker, only as far as the text needs (4.6:1), also in the HTML
  report; `--psu-pivot-chart-tile-contrast: 0` keeps every tile's colour. The treemap's Entries in the
  chart settings show each tile's colour, and the menu search says when it shows only its first
  results. The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.12.0/packages/pivotkit-react/CHANGELOG.md)
  has every change ([#256](https://github.com/eizedev/powershell-universal-components/issues/256)).

### Fixed

- A stylesheet that loads after the report, such as one from `New-UDApp -Stylesheets`, or a
  `<style>` added later, now recolours the chart without a theme switch. Before, the chart kept its
  first colours until the next switch
  ([#256](https://github.com/eizedev/powershell-universal-components/issues/256)).

## [0.11.0] - 2026-11-26

### Added

- `Invoke-UDPivotReport -Engine Rest` takes `-Locale`, `-Numbers` and `-FlatHeader` and passes them
  to pivotkit-server's render routes as `locale`, `numbers` and `flatHeader`, so with the same
  `-Locale` and server settings both engines write the same CSV and JSON. They need pivotkit-server
  0.3.0 or later; an older server's answer names that version. `-TimeZone` stays with `-Engine Node`
  ([#135](https://github.com/eizedev/powershell-universal-components/issues/135)).
- Theme properties for pivotkit's zone colours and chip controls: `--psu-pivot-zone-rows`,
  `-zone-columns`, `-zone-values`, `-zone-filters`, `-zone-tint`, `-zone-tint-base`,
  `--psu-pivot-control-icon`, `--psu-pivot-sort-arrow`, `--psu-pivot-sort-arrow-rest`, `--psu-pivot-field-hover` and
  `--psu-pivot-chart-reference`, per light and dark mode, listed on the new Theme properties page
  with every other property. Without them
  the report keeps pivotkit's values: the sort arrow in the accent, the up-down mark of the other
  headers that sort in the muted text colour.
- The page "Coming from UniversalDashboard.Pivot" maps every parameter, aggregator and renderer of
  `New-UDPivot` to `New-UDPivotReport`, names those without a counterpart, states the PowerShell and
  PSU versions, and shows one report before and after; the pivot overview and the module README
  link it
  ([#121](https://github.com/eizedev/powershell-universal-components/issues/121)).

### Fixed

- `Invoke-UDPivotReport -Engine Rest -Parameter` explains the answer current pivotkit-servers give
  when none of their sources takes parameters ("this server has no source that takes params"):
  leave `-Parameter` out, or use a source that declares them. The older `no key "params"` still
  names pivotkit-server 0.2.0
  ([#132](https://github.com/eizedev/powershell-universal-components/issues/132)).

### Changed

- The report runs on pivotkit-core and pivotkit-react 0.11.0, pivotkit-report 0.7.0 and
  pivotkit-xlsx 0.8.0. Readers see the zone colours in the chips and in the field names of the
  table's header, a sort mark on every header that sorts, "Default order" in a field's menu, a
  choice of the decimal mark when an import is unclear, and "Entries" instead of "Series" in the
  chart settings. The [pivotkit changelog](https://github.com/eizedev/pivotkit/blob/pivotkit-react%400.11.0/packages/pivotkit-react/CHANGELOG.md)
  has every change.
- Smaller corners (buttons, chips, notes, a field's name in the table's header) are pivotkit's
  `7px` instead of `4px`. To keep the earlier look, set `--psu-pivot-radius-sm: 4px`.
- The field type icons are the muted text without an app's `--psu-pivot-type-*`, as pivotkit's own
  neutral default: colour marks the zones, not the field types. With pivotkit 0.10.0 this also
  makes the empty report's field pills and the border of a value chip grey. For the earlier
  colours, set the four `--psu-pivot-type-*` properties per mode; the themes page has the light
  and dark values.
- The component passes the React hooks lint rules, which are now errors in CI: the latest props
  for its event handlers are kept in a ref written in an effect, not during render
  ([#217](https://github.com/eizedev/powershell-universal-components/issues/217)). The reader's view, a loaded file,
  `-OnViewChange`, `-OnCellClick` and the templates work as before. New templates from the server
  replace the ones saved in the browser in the same render, not in one after it.

## [0.10.1] - 2026-11-25

### Fixed

- `Invoke-UDPivotReport -Engine Rest` without `-OutFile` returns a `byte[]` again, as with
  `-Engine Node`. Since 0.9.0 it returned an `object[]` of single bytes: `[string]` of it gave the
  byte values joined by spaces, so an HTML report shown in a page read `60 33 100 ...`
  ([#204](https://github.com/eizedev/powershell-universal-components/issues/204)). Large answers and
  requests no longer pass through PowerShell's pipeline byte by byte.

## [0.10.0] - 2026-11-25

### Fixed

- A store error of the server, such as a folder it cannot write, no longer shows the server's path to
  the reader. Only the module's own refusals (a name, a limit, a busy store, rights) and a text that
  the app's store throws reach the browser. Any other error goes to the app's log as a warning, and
  the reader reads "The server could not change the views."
- `Invoke-UDPivotReport -Engine Node` renders when `PSU_COMPONENT_PIVOT_SCHEMA_URL` is a path. The
  temporary view file leaves `$schema` out; before, the path stopped every render from a schedule.
- A time without an offset in a pivotkit-server answer is read as UTC, as documented, not as the
  server's local time.
- `ConvertTo-UDPivotViewFile` ends the file with a newline, as its help says.
- A field or column name with `$` shows as written in the notices above the report; `$&` and similar
  patterns were replaced.
- A description cut at its limit no longer ends in half of an emoji or another character outside the
  Basic Multilingual Plane.

### Changed

- pivotkit-core 0.10.0, pivotkit-react 0.10.0, pivotkit-report 0.6.0 and pivotkit-xlsx 0.7.0, all
  pinned. What readers see:
    - On a phone, the settings button shows its icon only, and table headers wrap between words.
    - A menu that a low window cuts off fades out at its end.
  The [pivotkit changelogs](https://github.com/eizedev/pivotkit/blob/609c8602e0b589922a7f31e620b32155f9c7340d/docs/getting-started/upgrading.md?plain=1#L123) list all changes.
- **Breaking:** a loaded CSV or Excel file with numbers such as `1,234` or `1.500` reads them in the
  notation of the report's locale and says so in a note.
    - Who is affected: readers of a report with `-AllowImport` who load such files.
    - What to do: check such a column after the update.
- **Breaking:** `-Labels` no longer uses the key `settingsShort`; its text is not shown.
    - Who is affected: an app that sets `settingsShort` in `-Labels`.
    - What to do: remove the key.
- **Breaking:** a shared view of a template store takes no origin from the request's headers for a
  `-SchemaUrl` path. It takes the origin of an https `PSU_COMPONENT_PIVOT_SCHEMA_URL`, else it names
  pivotkit's schema address. A view a reader saves for themselves keeps the origin of the request.
    - Who is affected: an app that publishes shared views with a `-SchemaUrl` path and no https default.
    - What to do: to keep your own address in them, set `PSU_COMPONENT_PIVOT_SCHEMA_URL` to it.
- `ConvertTo-PSUComponentData`, the data conversion all modules share, keeps its C# converter in
  `RowConverter.cs` and its helpers one function per file. The rows it returns are unchanged.
- The module's code is one function per file in `Public/` and `Private/`; the `.psm1` only loads them.
  Commands, parameters, help and output are unchanged
  ([#163](https://github.com/eizedev/powershell-universal-components/issues/163)). The settings files in
  `Private/Settings/` load in the order of their names on every file system.
- The help of `New-UDPivotTemplateStore` shows a store you can run: one file per view in a folder.

## [0.9.1] - 2026-11-22

### Added

- The showcase's Events page has a button that reads the report's view with `Get-UDElement`.

### Fixed

- `Get-UDElement -Id <report id>` returns the reader's current view as `.view`, as documented.
  It returned the string `"null"` on PSU 2026.2 and 2026.3. It now returns only `id` and `view`, not
  the rows ([#158](https://github.com/eizedev/powershell-universal-components/issues/158)).

## [0.9.0] - 2026-11-22

### Added

- `Invoke-UDPivotReport -Engine Node -Numbers Full|Shown` and `-FlatHeader`: pivotkit-cli 0.5.0's
  `--numbers` and `--flat-header`. CSV and JSON numbers rounded to the decimals the view shows, and a
  CSV file with one header row
  ([#153](https://github.com/eizedev/powershell-universal-components/issues/153)).
- `New-UDPivotReport -Uri -Source -Token` shows the rows of a pivotkit-server source for the signed-in
  person, also when a link from pivotkit's `create_link` opens the page
  ([#144](https://github.com/eizedev/powershell-universal-components/issues/144),
  [rows from a server](https://powershell-universal-components.eize.dev/pivot/server-rows/)).
    - PowerShell fetches the rows from the server's rows route (`POST /sources/records`) with the
      person's token, `$AccessToken` of PSU's OpenID Connect sign-in. The browser makes no request to
      the server, and the token never reaches it.
    - The server's answer goes to the report as JSON text, never as PowerShell objects. The report
      parses it in the browser.
    - A link's parameters come from the page's query string (`$Query`, or `-Query`), only those the
      server lists in the source's `linkParams`. `-Parameter` sets them instead.
    - `-View` takes the name of a view the server publishes for the source: only the fields it uses
      leave the server.
    - `-MaxBytes` (default 32 MB, at most 64 MB) caps the answer. The module reads it in pieces and
      stops past the cap.
    - `-Parameter` also binds as `-Params`, the name of the issue.
    - When the server refuses, the report tells the reader in plain words, in English or German. The
      operator's message with a fixed error id goes to the warning stream, the app's log.
      `-ErrorAction` or `-ErrorVariable` get the error itself; `-ErrorAction Stop` throws it. The new
      error ids are `PivotRowsNotAllowed`, `PivotNoData` and `PivotServerBusy`.
    - A page without a token asks the reader to sign in, and a token without the server's scope says
      the service is not set up for the sign-in.
    - A link's view that needs a field the server held back says which field above the report.
- `Get-UDPivotSource` gives each source `Records`, `LinkParams`, `Views`, `Rows` and `DataAsOf`, where
  the server sends them.
- `PivotServerProblem` has `NotShown`, the fields of a `NOT_ALLOWED` answer of the rows route.
- The docs list the module's own network requests next to pivotkit's
  ([#146](https://github.com/eizedev/powershell-universal-components/issues/146),
  [network requests](https://powershell-universal-components.eize.dev/pivot/events/#network-requests)).
- A sizing section: what the rows of a server take in the browser, the PowerShell process and PSU's
  server process, measured on PSU 2026.2.5 and 2026.3.4, and `DOTNET_GCHeapHardLimit` per PSU process.
- pivotkit 0.9's chart types in views and in `Invoke-UDPivotReport -Layout`: `combo` (bars and lines)
  and `treemap`. High and low points on a chart, `chart.referenceLines.extremes`.
- pivotkit 0.9's view keys pass `ConvertFrom-UDPivotView`, view files, `-Templates` and the template
  stores: `fieldLabels` (a field's name of the report's own), `display = 'both'` (the table and the chart
  side by side), `sort[].column` (rows sorted by one column) and a colour scale's `conditional.colors`.
  The check refuses a `fieldLabels` that is no object of field names with a text of 1 to 256
  characters each.
- Theme properties `--psu-pivot-chart-axis` (falls back to `--psu-chart-axis`) for the chart's axis
  line, and `--psu-pivot-chart-other` for a pie's slice "Other (n)". Without it the slice takes
  pivotkit's colours: the muted text in the light theme, a grey in the dark.

### Changed

- pivotkit-core 0.9.0, pivotkit-react 0.9.0, pivotkit-report 0.5.0 and pivotkit-xlsx 0.6.0, all pinned.
  What readers see:
    - Chart settings offers **Bars and lines** and **Treemap**, and **High and low points** under
      Reference lines.
    - A pie or donut without a legend puts its smallest slices into one grey slice "Other (n)" when
      their labels have no room.
    - The messages about a loaded view no longer name pivotkit.
    - A click on a bar, a point or a heatmap cell opens a menu at it: **Show the rows**, **Only …** and
      **Without …**. A double click opens the rows at once.
    - **Name** in the menu of a field in Rows, Columns or Filters, a tab **Both** for the table and the
      chart side by side, **Colours** for a colour scale, a click on a column's name sorts by that
      column, and a date in Filters can be grouped.
    - A tip on stacked bars of a value that does not add up (`stackedTotal` for `-Tips`).
    - On a touch screen every button and menu row is at least 44 by 44 pixels.
    - The German texts and the tips are part of the module's one bundle, as before: PSU loads no
      new file.
- **Breaking:** `-OnCellClick` for a chart point runs at **Show the rows** in the point's menu or at a
  double click, no longer at the first click. The docs of the event say so.
    - Who is affected: an app whose `-OnCellClick` reacts to clicks on chart points.
    - What to do: tell readers to use **Show the rows** or a double click.
- **Breaking:** `ConvertFrom-UDPivotView` takes `display` in lower case only, as pivotkit writes it:
  `'Table'` is refused. Before, any case passed.
    - Who is affected: a script or view that writes `display` in another case.
    - What to do: write `'table'`, `'chart'` or `'both'`.
- The bundle is about 1.8 MB, 550 KB with gzip.
- Views with the new keys need this version on every PSU server that reads them. Module 0.8 skips a
  view with `display = 'both'` in a view folder or store with a warning, refuses it in `-View` and
  `-Templates`, and drops `fieldLabels`. Update every server that shares
  a template store or a view folder before readers save such views.
- The chart's axis line takes `--psu-chart-axis` where an app sets it, also when it sets
  `--psu-pivot-border` for the report's other lines.
- `Invoke-UDPivotReport -Engine Node` names Node 24 or later for pivotkit-cli 0.5.0 and later
  (Node 22 for pivotkit-cli 0.4 and older).

### Fixed

- `-ErrorVariable` holds the error that stops a command, once. It also held each step the error took
  through the module, often eight records or more. With `-ErrorVariable +name`, the entries you had
  before stay. This holds for every command of the module
  ([#153](https://github.com/eizedev/powershell-universal-components/issues/153)).
- **Breaking:** with `-ErrorAction SilentlyContinue` or `Ignore`, a command of the module went on after
  its own error: `Invoke-UDPivotReport` without a command line still tried to run it, and
  `ConvertFrom-UDPivotView` returned a result for a view it had refused. Such an error now stops the
  command with every `-ErrorAction`
  ([#153](https://github.com/eizedev/powershell-universal-components/issues/153)).
    - Who is affected: a script that calls a command of the module with `SilentlyContinue` or `Ignore`
      and goes on after its error.
    - What to do: catch the error with `try` and `catch`.
- **Breaking:** `New-UDPivotReport -Tips` refuses an id pivotkit does not know, and names the ones it
  knows. A wrong id or a notice id such as `filterEmpty` went to pivotkit, which ignored it. An id in
  other case, such as `Values`, now reaches pivotkit in its spelling
  ([#154](https://github.com/eizedev/powershell-universal-components/issues/154)).
    - Who is affected: an app that passes an unknown id to `-Tips`. The report stops with an error.
    - What to do: remove the id or use one the error names.
- The views page lists the chart settings in a table of their own
  ([#154](https://github.com/eizedev/powershell-universal-components/issues/154)).

## [0.8.0] - 2026-11-18

### Added

- `Get-UDPivotSource` lists the sources of a pivotkit-server that the caller may use (`GET /sources`),
  with the same sign-in parameters as `Invoke-UDPivotReport -Engine Rest`
  ([#141](https://github.com/eizedev/powershell-universal-components/issues/141)).
    - Each source has its id, title, description, kind, parameters and whether links and schedules
      work for it.
    - `DataMaxBytes` says how large a request with `-Data` the caller may send.
    - An empty list writes the server's reason to the warning stream.
- `Invoke-UDPivotReport -AsLink` returns a link to the report that expires, instead of the file
  ([#141](https://github.com/eizedev/powershell-universal-components/issues/141)).
    - The server keeps the report (`POST /views/render` with `save: true`).
    - The result has `Url`, `ExpiresAt`, `Rows`, `RequestId`, `Format`, `FileName`, `Bound`,
      `DataAsOf` and `Message`.
    - Where the server gives no link, the new error id `PivotNoLink` says so plainly, with the
      server's reason.
- The errors of pivotkit-server carry its answer as a record: `$_.TargetObject` is a
  `PivotServerProblem` with `Status`, `Code`, `Title`, `Detail`, `RequestId`, `Retryable`,
  `RetryAfter`, `Type` and `Findings`. A page can tell the reader why a call failed by its code
  ([#141](https://github.com/eizedev/powershell-universal-components/issues/141)).
- `$_.Exception.Data` holds `Title` and `Detail` too. Its other keys and the error ids stay.
- `Invoke-UDPivotReport -Template` gives an HTML report of the command line a print template of your
  own. It goes with `-Format html` and `-Engine Node`. With `-Engine Rest` the server's source decides
  the template, so the function refuses it there
  ([#140](https://github.com/eizedev/powershell-universal-components/issues/140)).
- Theme properties for the field type colours: `--psu-pivot-type-string`, `--psu-pivot-type-number`,
  `--psu-pivot-type-date` and `--psu-pivot-type-boolean`. Without them the colours stay pivotkit's
  ([#137](https://github.com/eizedev/powershell-universal-components/issues/137)).
- Theme properties for the tabs and buttons of pivotkit-react 0.8.1: `--psu-pivot-tab-*`,
  `--psu-pivot-icon-button-*`, `--psu-pivot-button-border*` and `--psu-pivot-primary-*`. Without them
  the parts follow the report's colours as before. A primary button's hover follows its own fill
  ([#137](https://github.com/eizedev/powershell-universal-components/issues/137)).

### Changed

- The docs give both zone heights, measured on PSU: about 150 pixels in the 2×2 grid, about 390
  pixels in one column.
  The showcase screenshots show pivotkit 0.8's toolbar and zones
  ([#143](https://github.com/eizedev/powershell-universal-components/issues/143)).

## [0.7.2] - 2026-11-18

### Changed

- pivotkit-react 0.8.1 ([release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.8.1),
  [upgrading from 0.8.0](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L454)).
  pivotkit-core stays at 0.8.0, pivotkit-report at 0.4.0 and pivotkit-xlsx at 0.5.0, all pinned.
  What readers see:
    - The four zones form an even 2×2 grid: Filters and Columns on top, Rows and Values below, in
      equal halves. In a narrow report they stand in one column.
    - Each zone has a frame and is a little taller. Adding a field no longer moves the other zones.
    - The Filters hint is shorter: "Add or drop a field to filter".
    - Folding the field list to its rail gives the zones the freed width.
- pivotkit 0.8.1 adds theme tokens for the zone frames, the tabs, the icon buttons, the buttons
  and the primary buttons. The module's PSU theme needs no new properties for them: they take PSU's colours from
  the tokens it already sets. The zone frames use the colour of `--psu-pivot-border-strong`.

## [0.7.1] - 2026-11-18

### Added

- `-SchemaUrl` takes a path on the PSU server, such as `/assets/pivot/schema/view-file-2.json`. One
  value fits every instance, a local one on `http://localhost` included
  ([#138](https://github.com/eizedev/powershell-universal-components/issues/138)).
    - The browser writes the path with the page's origin.
    - The template stores and `ConvertTo-UDPivotViewFile` take the origin of an https default.
    - Without one, they take the origin of the request (`Origin`, the page address, `Referer`). A
      template store uses the request of the save.
    - Without either, they stop with an error.
- A module-wide default for `-SchemaUrl`: the environment variable `PSU_COMPONENT_PIVOT_SCHEMA_URL`
  of the PSU process. An explicit `-SchemaUrl` still wins, `''` included.
- The module ships pivotkit-core's `view-file-1.json`, `view-file-2.json` and `view-2.json` in its
  `schema` folder. They come from the pivotkit-core version the bundle is built from, so a host can
  publish the matching copy.

### Changed

- **Breaking:** `New-UDPivotReport`, `ConvertTo-UDPivotViewFile` and the template stores check
  `-SchemaUrl` the same way: `''`, an https address or a path; no spaces, at most 2,000 characters, no
  user name or password. The scheme may be in any case. `ConvertTo-UDPivotViewFile` and the stores
  took any text before. The error text is new in all of them
  ([#110](https://github.com/eizedev/powershell-universal-components/issues/110)).
    - Who is affected: an app that gives `ConvertTo-UDPivotViewFile` or a template store an `http://`
      address or another value that is no https address or path. It now stops with an error.
    - What to do: use an https address or a path on the PSU server.
- **Breaking:** an address of your own names the schema of the current format (view file format 2).
  A file of format 1 keeps pivotkit's `view-file-1.json` address, so it never names the schema of
  another format ([#110](https://github.com/eizedev/powershell-universal-components/issues/110)).
    - Who is affected: an app that writes view files of format 1 (views of version 1 or without a
      version) and relies on its own `-SchemaUrl` in them. Those files name pivotkit's address now.
    - What to do: nothing for pivotkit and the module, which read the file either way. A tool that
      needs your address reads files of format 2.

## [0.7.0] - 2026-11-18

### Added

- `-Zones Open` or `-Zones Folded`: how the zones start under "Fields in the report" (pivotkit's
  `zones`). Without it the report's height decides, as before: below 600 pixels (820 in the narrow
  layout) they start folded. Readers still fold and open them
  ([#133](https://github.com/eizedev/powershell-universal-components/issues/133)).
- `-DrillDownExport`: the drill-down panel's Export menu (copy, Copy as JSON, CSV and Excel of the
  rows behind a value, every column) without `-ExportData` (pivotkit's `drillDownExport`). Not with
  `-NoDrillDown`.
- The Views page lists the chart settings a view can hold since pivotkit 0.8.0 (`tooltip`, `zoom`,
  `stackPercent`, `hidden`, `referenceLines`, `colors`, `tooltipShare`), with an example that
  also uses `-Zones Folded`.
  `ConvertFrom-UDPivotView`, the view files and the template stores keep them as they are.

### Changed

- pivotkit 0.8.0 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.8.0),
  [upgrading from 0.7](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L471)):
  pivotkit-core and pivotkit-react 0.8.0, pivotkit-report 0.4.0 and pivotkit-xlsx 0.5.0, all pinned.
  What readers see:
    - Table and Chart are tabs on top of the result, with "Table settings" or "Chart settings"
      beside them. The chart type button, Options and Layout left the toolbar. More is always at
      the toolbar's end, with Help first; "Show tips" and "Show explanations" are there.
    - The zones sit under the heading "Fields in the report", which folds them. Each zone is a
      shelf with "+ Add", which places a field without dragging.
    - Charts: a zoom slider for a long axis, a click on the legend hides a series, stacks to
      100 %, reference lines (average, trend, a target), a colour per series, each value's share
      in the tooltip, and Export, Copy chart image.
    - The footer names the data's date range, and a grouping such as "Month of year" says which
      years it combines.
    - The row count says "2,190 of 4,386 rows" when a filter leaves rows out.
- **Breaking:** without `-ExportData` the drill-down panel has no Export menu any more. Readers still
  see the rows behind a value and can select and copy their text.
    - Who is affected: readers who export the rows behind a value.
    - What to do: `-DrillDownExport` brings the menu back without Source data; `-ExportData` brings it
      with Source data.
- **Breaking:** `-Labels`: pivotkit 0.8.0 no longer shows the keys `layout`, `showLayout`, `options`
  and `chartDisplay`, and says once in the browser's console which key holds that text now
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L511)).
    - Who is affected: an app that sets one of these keys in `-Labels`.
    - What to do: use `zonesTitle`, `tableSettings` and `chartSettings`. An app that sets `rowsCount`
      sets `rowsFiltered` too.
- The help of `-Tips`, `-FieldInfo`, `-ZoneInfo` and `-SettingInfo` and the Pivot pages name More,
  Help instead of Options, and the zones' heading instead of the Layout button.
- `Invoke-UDPivotReport` is tested with pivotkit-cli 0.4.0 and pivotkit-server 0.3.0. The file route
  it calls keeps every digit of csv and json, so 0.3.0's rounded inline numbers do not reach it. The
  Reports page says that `-Token` also sends a short-lived token another system signed
  (pivotkit-server's `auth.externalIssuers`).

## [0.6.0] - 2026-11-16

### Added

- `Invoke-UDPivotReport`: renders a view over rows into an Excel workbook, an HTML report, CSV, JSON
  or SVG without a browser, for endpoints, schedules and jobs. `-Engine Node` runs pivotkit's command
  line on the PSU server (pivotkit-cli 0.2.1 or later; the rows in a temporary folder only this user can
  read, removed afterwards); `-Engine Rest` calls a pivotkit-server's file route with the rows in the
  request (pivotkit's data in the request, source `inline:`), or with `-Source` over a source the
  operator configured. `-Data`, `-Parameter` and `-DataAsOf` need pivotkit-server 0.2.0 or later
  (pivotkit-server 0.1.1 answers `-Data` with `INVALID_INPUT (400)`, and the error then says which
  version `-Data` needs); `-Source` works with pivotkit-server 0.1.1. Input is a view, a view file
  or a layout (`-Layout @{ rows = 'Team'; values = @{ field = 'Hours'; agg = 'sum' } }`); output is a
  file (`-OutFile`) or its bytes. A view with errors throws with pivotkit's findings. Every failure
  has a fixed error id (`PivotServerUnreachable`, `PivotRedirectRefused`, `PivotTokenRefused`,
  `PivotDataTooLarge`, `PivotViewHasErrors`, `PivotServerError`, `PivotCliNotFound`,
  `PivotCliFailed`) with `Status`, `Code`, `RetryAfter`, `Retryable`, `RequestId` and `MaxBytes` in
  the exception's `Data`; a 403 `INSUFFICIENT_SCOPE` is `PivotTokenRefused` and says to ask for the
  REST scope with `-Scope`. An error from the server names its code, detail, findings and request id
  (from the problem document, else the `X-Request-Id` header; a crashed handler's 500 shows its
  `error` text), says when to try again (`Retry-After` in seconds or as a time) or that trying again
  may work (`retryable`), and for a 413 what to do by its code (`BODY_TOO_LARGE`: send less or use
  `-Source`; `LIMIT_EXCEEDED`: make the view smaller or filter). A body over the server's cap ends in
  its 413, also when the server answers while the body is still being sent. A header value outside
  printable ASCII (a token with an umlaut) is refused before anything is sent, naming the header,
  not its value. `-TimeoutSec` limits each REST call as a whole, including sending the body and
  reading the report in full. The rows are written into the request or the data file one by one, a
  DataTable straight from its rows, by a class compiled once per process (100,000 rows x 3 columns:
  0.1 s and about 30 MB instead of seconds and hundreds of MB); `-MaxBytes` (default 10 MiB, the
  server's default cap) stops oversized data before the rest is converted and before anything is
  sent. The Reports page has a section on size and memory. Rows are read by column name (the first
  row's columns), so another property order keeps its columns
  ([#114](https://github.com/eizedev/powershell-universal-components/issues/114),
  [#112](https://github.com/eizedev/powershell-universal-components/issues/112),
  [#129](https://github.com/eizedev/powershell-universal-components/issues/129)).
- Sign-in for `-Engine Rest`: a static token (`-Token`, a PSU secret) or OAuth client credentials
  (`-Credential` with `-TokenUri`, `-Scope`, `-Audience`, `-Resource`), the access token kept per
  runspace (per client, secret hash, scopes and server) until a minute before it expires and fetched
  again once after a 401. https only (http to this machine), no user info in an address, and a
  `-Uri` with a query string or fragment is refused (the routes are appended to its path, so the
  query would be dropped from the request); no redirects followed; the token and the secret appear in no message, `$Error`, verbose or debug output. The new page "Reports
  without a browser" has an Authentik example
  ([#115](https://github.com/eizedev/powershell-universal-components/issues/115)).
- Links from pivotkit: the report opens a view from pivotkit's share format in the address
  (`#pivot-<-Id>=1.<view>`, and `#pivot=1.<view>` without a key), which pivotkit's MCP tool
  `create_link` and REST route `/views/link` make for a source whose `link` is the PSU page and whose
  `linkKey` is the report's `-Id`. A link made for other data (its source id is not the report's
  `-SourceId`) is not loaded; the console says why. The report then writes its own entry in place of
  pivotkit's, so a reload keeps the view. The Views page has the configuration
  ([#116](https://github.com/eizedev/powershell-universal-components/issues/116)).
- `-ExportData`: Export, Source data downloads every row of `-Data` as a CSV or JSON file (pivotkit's
  `exportData`, off by default). `-ExportDataColumn` keeps it, and the drill-down's copies and files,
  to the columns it names; a name that is no column of `-Data` is an error, so a typo never widens the
  export, and the explanation next to Source data names those columns. It is no access control: the
  field list, the drill-down panel and `$EventData.rows` still carry every column, so a column readers
  must not have is removed before `-Data`. The Pivot page has a table of what the exports, the drill-down and Source data hand out
  ([#111](https://github.com/eizedev/powershell-universal-components/issues/111),
  [#113](https://github.com/eizedev/powershell-universal-components/issues/113)).

### Changed

- pivotkit 0.7.0 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.7.0),
  [upgrading from 0.6](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803)):
  pivotkit-core and pivotkit-react 0.7.0, pivotkit-report 0.3.0 and pivotkit-xlsx 0.4.0, all pinned.
- Export, HTML report carries the dark colours of the report's theme too. A reader on a dark screen
  sees the app's dark values (the `--psu-pivot-*` of `.ud-pivot-report [data-pk-theme="dark"]`), or
  PSU's dark greys without them. Paper stays light.
- A colour scale's middle colour on a dark screen is the dark theme's `--psu-pivot-scale-mid`.
  Without one, the cells run between the dark low and high colours.
- Print or save as PDF opens the print dialog in the click itself.
- A second click on a menu's button closes the menu in Safari.
- A field's filter rules show in one column as wide as the menu.

### Fixed

- **Breaking:** `-TemplatePath` lists only the view files made for the report's data (`-SourceId`, else
  `-Id`) and those that name no data, as the template stores do; it listed every file for every
  report ([#90](https://github.com/eizedev/powershell-universal-components/issues/90)).
    - Who is affected: a folder that holds views of one report under another id. They show only in
      that report now.
    - What to do: give each report the `-SourceId` its views name, or one folder per report.
- A shared `-Templates` entry with the name of a store's shared view showed twice in the Views menu;
  the store's view now takes its place, as for `-TemplatePath` files
  ([#91](https://github.com/eizedev/powershell-universal-components/issues/91)).
- A view from a link in the address bar is held to pivotkit's limits for views from outside (at most
  50 filters, 1,000,000 characters) instead of the app's own (128 filters); the tab's own view, kept
  in its sessionStorage, keeps the app's limits after a reload or the light/dark switch
  ([#105](https://github.com/eizedev/powershell-universal-components/issues/105)).

## [0.5.0] - 2026-11-15

### Security

- pivotkit-xlsx 0.3.1: a crafted Excel workbook could pass the size checks before parsing and fill
  the reader's browser memory (denial of service in the reader's own tab;
  [GHSA-c6vh-q36c-92r3](https://github.com/eizedev/pivotkit/security/advisories/GHSA-c6vh-q36c-92r3),
  pivotkit-xlsx 0.3.0 and earlier, so release 0.4.0 of this module with `-AllowImport`; update from
  0.4.0). Workbooks with namespace-prefixed elements are checked like the others. Also, a workbook's
  different texts and cell formats count against `importCells` while they are unpacked.

### Added

- `-ImportLimit`: pivotkit's limits for a file loaded with `-AllowImport` per report, e.g.
  `@{ fileBytes = 250MB; rows = 2000000 }` (`fileBytes`, `rows`, `columns`, `importCells`,
  `textLength`, `archiveEntries`, `unpackedBytes`; keys left out keep pivotkit's defaults). They go to
  pivotkit-react's `importLimits`, so the app's `-Data` keeps pivotkit's own limits. An unknown key or
  a value that is not a whole number of at least 1 is an error that names it
  ([#103](https://github.com/eizedev/powershell-universal-components/issues/103),
  [#106](https://github.com/eizedev/powershell-universal-components/issues/106)).

### Changed

- pivotkit 0.6.1 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.6.1),
  [upgrading from 0.4](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1554)): pivotkit-core and
  pivotkit-react 0.6.1, pivotkit-xlsx 0.3.1 and pivotkit-report 0.2.1, all pinned and in the one
  bundle (1.58 MB, 494 KB gzip). Export's table as CSV is called **Table as CSV (.csv)**; pivotkit's
  Source data export stays off (`-ExportData` follows,
  [#113](https://github.com/eizedev/powershell-universal-components/issues/113)). A view saved in the
  browser for a sheet of a loaded workbook opens on that sheet again. Dates before 1 AD carry their era
  ("Q1 2 BC"). Export has an HTML report, the chart as SVG and Print or save as PDF; Excel, the HTML
  report and print are light also from a dark app. The chart's
  text is 14 px, the font weights are four (`--psu-pivot-weight-*`). `-Tips` knows the tip
  `colSubtotals`. The filter menus write view version 2 (below).
- **Breaking:** column subtotals are off unless a view turns them on; views the report saves name all
  four totals.
    - Who is affected: views without `totals` that relied on column subtotals.
    - What to do: add `totals = @{ colSubtotals = $true }` to the view.
- A colour scale without colours of its own runs from light to strong blue, the heatmap's colours,
  on screen and in the Excel export, not from red over yellow to green: it says "more", not "good" or
  "bad". `--psu-pivot-scale-low` and `--psu-pivot-scale-high` fall back to `--psu-pivot-heat-low` and
  `--psu-pivot-heat-high`; `--psu-pivot-scale-mid` adds a middle colour. The Themes page shows how to
  get red, yellow and green back
  ([#107](https://github.com/eizedev/powershell-universal-components/issues/107)).
- Themes: the corporate stylesheet sets each mode for the page and for the theme the report shows
  (`:root, .ud-pivot-report [data-pk-theme="light"]` and `:root[data-theme="dark"],
  .ud-pivot-report [data-pk-theme="dark"]`), so the Excel export and the HTML report of a dark app take
  the light values and a report pinned with `-Theme` takes those of its own theme. A stylesheet with
  `:root[data-theme="dark"]` alone still themes the screen, but its dark values reach those files.
- New theme properties: `--psu-pivot-input-border` and `--psu-pivot-rule` (the edge of a text field and
  the line between a menu's groups, PSU's neutral greys instead of pivotkit's blue-grey) and
  `--psu-pivot-weight-normal`, `-medium`, `-strong` and `-bold`. The admin panel of `-AdminRole` takes
  the report's corners, weights and text size (at least 14 px; its code was 13 px).
- pivotkit's view version 2 ([pivotkit#165](https://github.com/eizedev/pivotkit/issues/165)): every
  filter is `{ field, type, ..., not, blanks }` with the types `in`, `blank`, `text`, `compare`,
  `relative`, `top` and `value`. Views of version 1 (`include`, `exclude`, `label`, the operators
  `!=`, `notBetween`, `notEquals`, `notContains`) in `-View`, `-SavedView`, `-Templates`, view files,
  template stores and links still load with the same result: the report migrates them. The report
  writes version 2, so `-OnViewChange`, `Get-UDElement` and saved views carry it.
- View files: `ConvertFrom-UDPivotViewFile`, `-TemplatePath` and the template stores read format
  versions 1 and 2 and views of version 1 and 2; a newer one is still refused.
  `ConvertTo-UDPivotViewFile` and the stores write format version 2 with
  `https://pivotkit.eize.dev/schema/view-file-2.json` for a view of version 2, and format version 1
  with `view-file-1.json` for a view of version 1 or without a version, so stored views of version 1
  stay readable by older releases.
- The shipped view "Open work per team" and the showcase's "Lead time per customer" are views of
  version 2. Docs: the Views page has a section on filters (types, `not`, `blanks`, version 1).

## [0.4.0] - 2026-11-11

### Added

- `-AllowImport`: readers load a CSV, TSV, JSON or Excel file (`.xlsx`) of their own into the report,
  read in the browser and never uploaded: a Data menu, a file dropped onto the report and a preview
  with a type per column and the sheet of a workbook; Back to original data and Undo go back to the
  app's data ([pivotkit#44](https://github.com/eizedev/pivotkit/issues/44)). The Excel reader
  (pivotkit-xlsx) is part of the bundle and runs only when the first workbook is read; CSV and JSON
  files are read in a worker the module ships next to its bundle (`import-worker.<hash>.js`, about
  26 KB), or on the page where a Content-Security-Policy keeps the worker from starting. `-Data` may
  be empty: the report then asks for a file. The bundle grows from 1.27 MB (391 KB gzip) to 1.41 MB
  (434 KB gzip): 69 KB (19 KB gzip) are the Excel reader, the rest pivotkit's import UI and menus.
- While a reader's file is shown, its view stays out of the address bar, `sessionStorage`,
  `Get-UDElement` and `-OnViewChange`, `-OnCellClick` does not run (its rows would carry the file's),
  and views the reader saves go to the browser's store per file, never to `-TemplateStore` or
  `-OnSaveTemplate`; the reader's own server views of the app's data leave "My views" meanwhile.
  Back to original data shows the app's last view, also after more loads than Undo keeps. PSU's
  light/dark switch and `Sync-UDElement` keep the file shown with its view (pivotkit keeps it per
  report in the page's memory; `-OnDataLoad` hears `restore`).
- `-OnDataLoad`: runs on the server when the data shown changes (a file loaded, the app's data again,
  Undo, Redo) with the cause, the file's name, size and type, the sheet, rows, columns (the first 200
  names and types) and the codes of the readers' notes; never a value of the file.
- Docs: the page [Readers' own files](https://powershell-universal-components.eize.dev/pivot/import/);
  the showcase app has a page "Your file" with the tickets, a file next to them and the events.

### Changed

- pivotkit 0.4.0 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.4.0))
  and the new pivotkit-xlsx 0.1.0: the Start over menu (Reset and New, empty report) after
  Undo and Redo, the Views menu regrouped (This view, Shared views, My views, Share this view), menu
  groups and a More menu only for buttons that do not fit.
- The help of `-SourceId` and the docs (Templates, view files and roles) say when to set it: a report
  whose data changes per call under the same `-Id` (an uploaded file, a parameter) sets `-SourceId` per
  data source, else the views saved for all of its data show together
  ([pivotkit#116](https://github.com/eizedev/pivotkit/issues/116)). The default stays `-Id`, so views
  readers saved keep showing.

### Fixed

- A shared view of `-TemplateStore` with the name of a `-TemplatePath` file takes the file's place in the
  Views menu. The menu listed the read-only file next to it, so an admin's Publish or Save over a
  shipped view looked lost; deleting the shared view offers the file again
  ([#73](https://github.com/eizedev/powershell-universal-components/issues/73)).

## [0.3.0] - 2026-11-09

### Changed

- pivotkit 0.3.0 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.3.0)):
  the menus of a chip, Options and Views are in levels (a first level that says what is set, a topic's
  level in place with Back, a search that finds a choice of any level, "/" goes to it); the Filter
  level rebuilt with a summary card (what the table shows of the field and why the rest does not,
  Reset filter), quick choices for a date (This year, Last N years, months or days, counted back from
  today or the latest record), Years combined for a grouping that repeats every year, Pick items and
  Rules (the item itself, its total or its name compared), each applied at once; a field in Filters
  opens the same level. Views: Save as, Share (Copy link, Copy view as JSON, Download view, Load view)
  and the questions before a delete or a publish are levels of the menu. A press inside a menu no
  longer drags the chip that opened it. New filter types in a view, `compare` and `relative` (with
  `anchor`); views saved by earlier versions load unchanged, and the template stores keep the new
  filters as they are. The docs describe the menus and the view's filter types.
- **Breaking:** labels a `-Labels` override may use changed again. New: `summary*`, `quick*`,
  `anchor*`, `yearsCombined*`, `rule*`, `back`, `searchMenu` and more. Gone: `moreFilters`,
  `itemsPicked`, `itemsShown*`, `pickedPlus`, `ruleOut`, `quickCustom`, `conditionOnNames`,
  `removeConditions`, `removeFilter`, `chooseValues`, `valueFilter`, `change`, `removeSetting`,
  `topStart`, `binsStart`, `filterIs`, `groupBy`, `resetSections`, `resetSectionsDone`.
    - Who is affected: an app that sets one of the keys that are gone. Their text is ignored.
    - What to do: remove those keys, and set the texts of the new keys you want to change.
- The report's default height (without `-Height`) is one screen: the window's height minus 160
  pixels for PSU's app bar and a page title, between 600 and 1400 pixels (was minus 200, between 480
  and 1400). The whole report is on screen when the page loads, and the table shows more rows below
  the toolbar, the zones and a tip; below 600 pixels pivotkit would fold the zones. `-Height` sets
  another one, as before.
- The example showcase's pages with one report (Templates, Fields) take the default height instead
  of 640 pixels; the Events page keeps 640 so its event log stays in view.

## [0.2.0] - 2026-11-08

### Changed

- pivotkit 0.2.0 ([pivotkit-react release](https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react%400.2.0)):
  Save, Save as and New, empty report in the Views menu with the loaded view's name and an
  unsaved-changes dot in the toolbar; sorting by a click on a table header; a view's unused parts as a
  warning in plain words; field menus with one line per setting.
- **Breaking:** labels a `-Labels` override may use changed: `issues`, `viewMissingFields`,
  `viewOtherIssue(s)` and `valuesFilterHint` are gone.
    - Who is affected: an app that sets one of these keys.
    - What to do: set the text under the new key (see pivotkit-react's CHANGELOG for the new keys).
- **Breaking:** view names in the template stores match as in pivotkit's Views menu: the same
  characters in the same case (after trimming). `Sales` and `sales` are two views; before, saving
  `sales` replaced `Sales` without pivotkit asking. Files of new views carry a hash of the name as it
  is. A view saved by 0.1.0 is replaced in its file; in a custom store whose `-Get` returns only the
  Json it moves to the new key on its next save, and the old key is deleted.
    - Who is affected: readers who save a view under a name that differs from an existing one only
      in case. They get a second view.
    - What to do: delete the view that is not wanted.
- `New-UDPivotTemplateStore`: `-Get` may return objects with `Json` and `FileName`; a save over such a
  view gets its `FileName`, so `-Save` replaces it where it is stored. The SQL Server example returns it.
  `-Delete` must succeed for a key that is not stored: after a save the module also removes the other
  places a view of the name may be under, and a failure there is a warning in the log, not an error
  for the save. On several PSU nodes the store's own unique key (scope, user, `FileName`) keeps a
  name once; the module's lock holds on one machine only.
- `ConvertFrom-UDPivotViewFile` also returns `Generator` (name and version of what wrote the file).

### Fixed

- Saving or publishing a name that exists replaces that view in both template stores (an upsert, as
  pivotkit 0.2.0's Save expects), also a view stored under another file name (copied into the folder by
  hand, saved by 0.1.0) and a view that names no data; before, these got a second entry. A view stored
  twice is left once. `-OnSaveTemplate` and `-OnPublishTemplate` document that a save sends existing
  names. Listing, the check and the write of a custom store run under the store's lock, as in the file
  store.

## [0.1.0] - 2026-11-08

### Added

- `New-UDPivotReport` on pivotkit 0.1.0 (pivotkit-core and pivotkit-react from npm): a field list with
  search that collapses to a rail, Rows, Columns, Values and Filters with drag and drop and a menu on
  every field, aggregators and "show values as", date grouping, filters with value counts, table or
  chart (bars, lines, area, pie, donut, heatmap, Automatic) with display settings, Enlarge and Full
  screen, drill-down to the source rows with its own Enlarge, Copy and CSV/Excel export, undo and redo,
  the Views menu (shared views and my views, view files: Copy, Download, Load), and Excel, CSV and PNG
  export, Copy table and Copy data as JSON. pivotkit's lazily loaded menus are part of the module's one
  bundle (PSU serves only the registered bundle). Copying works over plain http too (pivotkit's
  fallback without the Clipboard API, measured in Chromium, Firefox and WebKit).
- Data straight from DataTables, REST results and PowerShell objects with their original column names;
  dates stay dates, `-TimeZone` (default: the server's zone) for dates with an offset.
- `New-UDPivotReportPlaceholder` for `New-UDDynamic -LoadingComponent`: pivotkit's own skeleton of the
  report in its colours while the server builds the data (reduced motion respected, announced to screen
  readers); it also makes the browser load the module's code at once. The showcase uses it.
- Data conversion without a function call per cell: the showcase's 5000-row DataTable takes about 40 ms
  instead of 2.4 to 2.9 s on the test instance, the table appears after about 0.46 s instead of 2.6 s.
- Field names and descriptions: `-FieldDefaults` with `Label`, `Description`, `Href` (https only),
  `Order`, `Agg`, `Format`, `DrillFormat` and `Type`, checked on the server; `-FieldDescriptions` (field
  name to text); `-Schema` from a JSON Schema or an OpenAPI 3 / Swagger 2 document (hashtable, JSON,
  file or https URL fetched on the server with timeout and size cap) with `-SchemaName`, read by
  pivotkit-core's `fieldDefaultsFromSchema` in the browser; `Get-UDPivotSqlColumnDescription` reads
  SQL Server column descriptions (`MS_Description`) for `-FieldDescriptions`. `-FieldInfo` and
  `-ZoneInfo` decide the "i" of fields and zones.
- `-ChartOptions` (plain JSON over the chart's ECharts option), `-Tips` (On, Off or tip ids; dismissed
  tips are remembered per report), `-Label` (the report's name for screen readers, also on the
  placeholder).
- Templates: `-Templates` (Scope shared or user, `File` for a view file), `-TemplatePath` (folders of
  pivotkit view files, checked on the server, read-only shared views), `-TemplateStore` with `Browser`,
  `New-UDPivotFileTemplateStore` (view files per user and shared, next to the PSU repository, lock and
  atomic writes, caps) or `New-UDPivotTemplateStore` (Get/Save/Delete/Publish script blocks for a
  database, Valkey, S3: the module checks users, roles, names, views and limits). `-AdminRole`: who
  publishes and deletes shared views, checked in the event handlers with the event's `$Roles`, and the
  admin panel under the report (view JSON, columns and types, timings). Without a signed-in user the
  reader's own views stay in the browser. `-UserName` and `-Roles` for calls from script blocks that
  do not see `$User` and `$Roles`.
- View files: `ConvertFrom-UDPivotViewFile`, `ConvertTo-UDPivotViewFile`; `-SourceId`, `-SourceName`
  (the data a view file or link was made for) and `-SchemaUrl`.
- `-SettingInfo`, `-FieldList` and `-Grow` (a report with a height stays inside it, also in a card of a
  fixed size).
- `-View` (hashtable or JSON), `-Labels`, `-Locale` (English and
  German, default en-US), `-Theme`, `-Height` (default: the window's height), `-FileName`, `-NoDrillDown`, `-NoAddressBar`.
- `-OnViewChange`, `-OnCellClick`, `-OnSaveTemplate`, `-OnDeleteTemplate` (with the entry's `scope`)
  and `-OnPublishTemplate` (for `-AdminRole`); saving, publishing and deleting show in the report once
  the server confirmed them, and a server's refusal shows its message.
- `Private/SHARED.txt`: the content hashes of the repository's `shared/` code the module was built from.
- `ConvertFrom-UDPivotView`: checks a view from the browser (size, depth, shape, known keys only) before
  it is stored.
- Light and dark theme in PSU's colours, following the app's switch; a corporate design from the app's
  stylesheet through the ECharts module's `--psu-chart-*` properties and the report's own `--psu-pivot-*`
  ones, per mode.
- The reader's view (fields, table or chart, chart type, collapsed groups) is kept in the browser tab
  per page and `-Id` (without `-Id`: the place of the call in the app script and the columns), so it
  survives PSU building the report anew on its light/dark switch and a reload; `Reset` goes back to `-View`.
  Two tabs on the same report keep their own views. The view is also written into the address bar
  (`#pivot-<id>=...`, in place, without history entries), so a reload keeps it and a copied link opens
  the same report layout; `-NoAddressBar` keeps it out (filter values would otherwise appear in the
  address, the history and copied links).
- `-SavedView`: the reader's view stored by the app (in `-OnViewChange`) starts a tab without a view of
  its own and never replaces the view another tab shows; the showcase uses it instead of
  `-View $Session:PivotView`, which made every tab of a browser take over the last change of another
  tab on reload.
- `examples/showcase.ps1`: a 5,000-row DataTable with shipped views (`examples/views`), a file template
  store, a language switch, the events and the report in page layouts (a card of a fixed height among
  them); `examples/templates.ps1`: an app with sign-in, readers' views on the server, publishing for
  two roles and the admin panel.

[Unreleased]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.16.0...HEAD
[0.16.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.15.0...PowerShellUniversal.Component.Pivot-v0.16.0
[0.15.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.14.0...PowerShellUniversal.Component.Pivot-v0.15.0
[0.14.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.13.0...PowerShellUniversal.Component.Pivot-v0.14.0
[0.13.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.12.1...PowerShellUniversal.Component.Pivot-v0.13.0
[0.12.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.12.0...PowerShellUniversal.Component.Pivot-v0.12.1
[0.12.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.11.0...PowerShellUniversal.Component.Pivot-v0.12.0
[0.11.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.10.1...PowerShellUniversal.Component.Pivot-v0.11.0
[0.10.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.10.0...PowerShellUniversal.Component.Pivot-v0.10.1
[0.10.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.9.1...PowerShellUniversal.Component.Pivot-v0.10.0
[0.9.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.9.0...PowerShellUniversal.Component.Pivot-v0.9.1
[0.9.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.8.0...PowerShellUniversal.Component.Pivot-v0.9.0
[0.8.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.7.2...PowerShellUniversal.Component.Pivot-v0.8.0
[0.7.2]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.7.1...PowerShellUniversal.Component.Pivot-v0.7.2
[0.7.1]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.7.0...PowerShellUniversal.Component.Pivot-v0.7.1
[0.7.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.6.0...PowerShellUniversal.Component.Pivot-v0.7.0
[0.6.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.5.0...PowerShellUniversal.Component.Pivot-v0.6.0
[0.5.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.4.0...PowerShellUniversal.Component.Pivot-v0.5.0
[0.4.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.3.0...PowerShellUniversal.Component.Pivot-v0.4.0
[0.3.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.2.0...PowerShellUniversal.Component.Pivot-v0.3.0
[0.2.0]: https://github.com/eizedev/powershell-universal-components/compare/PowerShellUniversal.Component.Pivot-v0.1.0...PowerShellUniversal.Component.Pivot-v0.2.0
[0.1.0]: https://github.com/eizedev/powershell-universal-components/releases/tag/PowerShellUniversal.Component.Pivot-v0.1.0
