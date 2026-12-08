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
- **Views saved by Pivot 0.1.0** in a template store are renamed to the current file name when a
  report lists the store, with a warning in the app's log. Pivot 0.17.0 stops supporting the old
  names: in a custom store whose `-Get` returns only the Json, a save then adds a second copy of such
  a view and a delete leaves it. Before you update to 0.17.0, open each report that uses such a store
  once. A reader's own views are renamed when that reader opens a report. A warning that both files
  are kept means two copies of a view: remove the one you do not need.
- **A published folder for the pivot schema** names the old version folder:
  [Your own copy of the schema](pivot/schema.md#your-own-copy-of-the-schema).
- **A showcase app** requires a minimum version of its component module. Update the component
  module first.

## What changed { #changes }

The breaks of each module's newest minor release and of the next release. Each entry names who is
affected and what to do. Older breaks are in the changelogs, [below](#older).

### In the next release { #next }

ECharts module:

- **The chart's own texts follow `-Locale`**, or the browser's language without it: the toolbox, "Total"
  in a stack's tooltip, the box plot's statistics and its "Outliers" series, the histogram's "Count"
  axis, the candlestick's "Price" and "Volume" series, and "No data".
    - Who is affected: an app with a `-ColorMap` entry or a click handler that names "Outliers",
      "Volume" or "Price".
    - What to do: set `-Locale` on that chart and name the series in that language, or set
      `-Locale en-US` to keep the English names.

### ECharts 0.3 { #echarts }

- **A tooltip of a bar, line, area or step chart shows the element under the pointer**, with the
  stack's total for a stacked segment, instead of every series at that position.
    - Who is affected: readers who compare the series of a position in the tooltip.
    - What to do: `-TooltipMode Axis` lists every series at the position.

### Pivot 0.14 { #pivot }

- **An address of `-HelpDocs` or of a question's `Docs` that the report's help would leave out is
  an error** when the app starts: one that starts with `//`, holds a backslash, has a colon before
  its first `/` (`https:foo`, `a_b:c`) or is `https://` without a host.
    - Who is affected: an app with such an address.
    - What to do: write it as `https://host/...`, or as a path on the PSU server such as `/docs/pivot/`.

### Older releases { #older }

The breaks of every release, marked **Breaking:**, are in each module's `CHANGELOG.md`:
[ECharts](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/CHANGELOG.md),
[Perspective](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Perspective/CHANGELOG.md),
[Pivot](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot/CHANGELOG.md),
[ECharts showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/CHANGELOG.md),
[Pivot showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md).
