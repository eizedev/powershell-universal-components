---
title: Upgrading
description: How to update a module on the PowerShell Universal server, and what to change in your apps for the newest release of each module.
---

# Upgrading

For everyone who runs the modules on a PSU server. The first part says how to update. The second
lists the changes of each module's newest release that need your action, and those of the next
release once `main` has any. Every other change is in the module's `CHANGELOG.md`.
[Versioning](versioning.md) says which releases may break things.

## Update a module { #update }

Read [what changed](#changes) first.

1. Install the new version of each module you use, the way you installed it:

    ```powershell
    Update-PSResource -Name PowerShellUniversal.Component.Pivot   # repeat for each module
    ```

    `Update-PSResource` puts the newest version in a folder of its own, next to the old one. To take
    a version you name instead, see [Versioning](versioning.md#before-100). From a release zip, copy
    the new `<version>` folder next to the old one in `Modules/<Module>/`.

2. Restart PSU. PowerShell imports the newest version it finds in the folder, but a process that has
    already imported the module keeps that version.
3. Readers reload their open pages. The bundle's file name holds a hash of its content, so a reload
    fetches the new code.
4. Remove the old version folder once nothing uses it. Installing a new version does not remove it.

What to check:

- **Every module carries its own copy of the code the modules share.** A fix in that code reaches a
  module only with that module's own release. Update every module you use.
- **Readers' views (Pivot)** live outside the module folder: in the reader's browser, in
  `pivot-views` next to the repository (`New-UDPivotFileTemplateStore`), or in your own storage
  (`New-UDPivotTemplateStore`). A release refuses view files of a newer format than it reads, so
  check before you go back to an older one: [View files](pivot/templates.md#view-files).
- **A published folder for the pivot schema** names the old version folder:
  [Your own copy of the schema](pivot/schema.md#your-own-copy-of-the-schema).
- **A showcase app** requires a minimum version of its component module. Update the component
  module first.

## What changed { #changes }

The breaks of each module's newest minor release, and of the next release once it has any. Each
entry names who is affected and what to do. Older breaks are in the changelogs, [below](#older).

### Pivot 0.19 { #pivot }

This release **has security fixes**: update. If your app uses them, also update
pivotkit-cli to 0.12.0 or later and pivotkit-server to 0.13.0 or later.

- **Pivot: readers can also export each CSV unchanged.** Export, Source data and the drill-down offer "CSV for
  Excel" and "CSV, unchanged", without the `'` before a text that a spreadsheet could run as a formula.
    - Who is affected: an app whose data holds text from strangers, such as a ticket's subject, or whose
      readers open every CSV in a spreadsheet.
    - What to do: set `-NoUnchangedCsv` ([Each CSV twice](pivot/readers.md#csv-twice)).
- **Pivot: a number item has the decimal mark of `-Locale`.** A field of numbers in Rows, Columns, a filter
  list or a chart shows `1,5` in a German report, not `1.5`, and so do the CSV, JSON and HTML exports. The
  lists of List Unique have `; ` between numbers there ([pivotkit#1481](https://github.com/eizedev/pivotkit/issues/1481)).
    - Who is affected: an app with a `-Locale` that writes a decimal comma and a script that reads such
      items from an export. Saved views keep working.
    - What to do: read the item with the comma and split such a list at `;`, or set the view's
      `formatting.locale` to `en-US`, which writes every number and date the English way.
- **Pivot: Source data's CSV for Excel follows `-Locale`.** `<name>-data.csv` has `;` and `1234,5` in
  German, and in every language a space between date and time. It had `,`, `1234.5` and a `T`.
    - Who is affected: a program that reads this file, where `-Locale` writes a decimal comma or the data
      has times.
    - What to do: take **All rows as CSV, unchanged** (`<name>-data-unchanged.csv`), which is the same in every
      language, or the JSON ([Each CSV twice](pivot/readers.md#csv-twice)).
- **Pivot: each CSV label of `-Labels` is now two**, `dataImport.notes.ERROR_CELLS` has no plural forms any more,
  and there are new texts.
    - Who is affected: an app whose `-Labels` set `exportCsv`, `exportDataCsv`, `drillCsv` or `ERROR_CELLS`,
      or give the report a language of its own.
    - What to do: set each CSV key twice, with `ForExcel` and with `Unchanged` at its end, such as
      `exportCsvForExcel`; write `ERROR_CELLS` as one text with `{count}`; translate the
      [new texts](https://pivotkit.eize.dev/reference/localisation/). Until then the built-in text of
      `-Locale` shows. With `-NoUnchangedCsv` the old CSV keys still name the one entry.
- **Pivot: `-ChartOptions` takes colours, fonts, `cursor` and tooltip settings only as plain CSS**, and no `tooltip`
  text on a single data item ([the rules](https://pivotkit.eize.dev/concepts/charts/#chartoptions-for-developers)).
    - Who is affected: an app that passes such settings in `-ChartOptions`.
    - What to do: look at the chart and the browser's console, which names what was left out.
- **Pivot: `-AllowImport` refuses more Excel workbooks that break the file format.** Some of them were read with a
  value missing or wrong.
    - Who is affected: readers who load workbooks that a program other than Excel wrote.
    - What to do: try one workbook of each program. Open a refused one in Excel and save it, or correct
      the program.

### ECharts 0.5 { #echarts }

- **The legend name of a `-Trend Linear` line follows `-Locale`**, or the browser's language without
  it: "Sales (tendance)" in French instead of "Sales (trend)".
    - Who is affected: an app with a `-ColorMap` entry or an `-OnLegendChange` handler that names a
      trend line, in a language whose text is not "trend" (French, Spanish, Italian, Portuguese,
      Finnish, Russian, Ukrainian, Japanese, Chinese, Korean).
    - What to do: name the trend line in that language, set `-TrendName`, or set `-Locale en-US` to
      keep the English name.

### Older releases { #older }

The breaks of every release, marked **Breaking:**, are in each module's `CHANGELOG.md`:
[ECharts](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/CHANGELOG.md),
[Pivot](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot/CHANGELOG.md),
[Event calendar](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar/CHANGELOG.md),
[Perspective](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Perspective/CHANGELOG.md),
[Survey](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey/CHANGELOG.md),
[Media](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Media/CHANGELOG.md),
[ECharts showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/CHANGELOG.md),
[Pivot showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md),
[Event calendar showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/CHANGELOG.md),
[Survey showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey.Demo/CHANGELOG.md),
[Media showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Media.Demo/CHANGELOG.md).
