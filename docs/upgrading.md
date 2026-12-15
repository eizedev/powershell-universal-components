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

### In the next release { #next }

- **Pivot: a `-FileName` that ends with the extension of the format exported gets it once.**
  `-FileName 'sales.csv'` downloads `sales.csv` from CSV, not `sales.csv.csv`; from Excel it stays
  `sales.csv.xlsx` ([pivotkit#1420](https://github.com/eizedev/pivotkit/issues/1420)).
    - Who is affected: an app that passes `-FileName` with a format's extension and relies on the
      doubled name.
    - What to do: pass the name without the extension, as `-FileName` asks.

### ECharts 0.5 { #echarts }

- **The legend name of a `-Trend Linear` line follows `-Locale`**, or the browser's language without
  it: "Sales (tendance)" in French instead of "Sales (trend)".
    - Who is affected: an app with a `-ColorMap` entry or an `-OnLegendChange` handler that names a
      trend line, in a language whose text is not "trend" (French, Spanish, Italian, Portuguese,
      Finnish, Russian, Ukrainian, Japanese, Chinese, Korean).
    - What to do: name the trend line in that language, set `-TrendName`, or set `-Locale en-US` to
      keep the English name.

### Pivot 0.17 { #pivot }

- **Pivot no longer renames views that Pivot 0.1.0 saved under its file names.** Pivot 0.15 and 0.16
  renamed them when a report listed the store. The file store and a store whose `-Get` returns
  `FileName` keep such a view working under its old name.
    - Who is affected: an app with `New-UDPivotTemplateStore` whose `-Get` returns only the view file
      text, with views saved by Pivot 0.1.0 that no report listed under Pivot 0.15 or 0.16. A save of
      such a view adds a second entry under the current name, and a delete leaves the old one.
    - What to do: before this update, update to Pivot 0.15 or 0.16 and load one report that uses the
      store: one load renames every shared view of the store, and each reader's own views are renamed
      when that reader loads a report. The app's log names each view file that could not be renamed
      ("was not renamed") and each one kept beside a view under the current name ("both are kept").

- **Pivot sorts month and day names in calendar order.** A text field of month or day names
  ([which fields](pivot/views.md#order-of-items)) is in calendar order ("Jan, Feb, Mar") until a
  view sorts it; it was A to Z. The report, its Excel and HTML exports and saved views follow
  ([pivotkit's upgrading notes](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-16)).
    - Who is affected: an app or a reader with such a field in a view that has no sort for it, and no
      `Order` from `-FieldDefaults` or `-Schema`; an app with `Invoke-UDPivotReport -Engine Node` or
      `-Engine Rest`, whose files follow the version of pivotkit-cli or pivotkit-server.
    - What to do: to keep A to Z, add `sort = @(@{ field = 'Month'; by = 'label' })` to the view. For
      the same order in the report and in the files, update pivotkit-cli or pivotkit-server to 0.11.0
      together with this module ([Two engines](pivot/reports.md#two-engines)). pivotkit-server
      0.11.0 and later also keep the dots of `-DataName` and of a source's title in a report's file
      name ([Reports from a pivotkit-server](pivot/reports-server.md#a-report-as-a-link)): set
      `-Title`, or read the file name from `FileName`. pivotkit-server 0.11.1 and later no longer add
      the extension twice: `sales.csv` gives `sales.csv` as CSV. [Compatibility](compatibility.md) names the
      server versions the module was tested with.

### Older releases { #older }

The breaks of every release, marked **Breaking:**, are in each module's `CHANGELOG.md`:
[ECharts](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/CHANGELOG.md),
[Pivot](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot/CHANGELOG.md),
[Event calendar](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar/CHANGELOG.md),
[Perspective](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Perspective/CHANGELOG.md),
[ECharts showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/CHANGELOG.md),
[Pivot showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md),
[Event calendar showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/CHANGELOG.md).
