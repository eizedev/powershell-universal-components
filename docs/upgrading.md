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

### Pivot 0.21 { #pivot }

- **Pivot supports PowerShell Universal 2026.3 and 2027.1**, no longer 2026.2 ([Compatibility](compatibility.md#psu)).
    - Who is affected: a server with PowerShell Universal 2026.2. The module still loads there, but nobody tests it.
    - What to do: update PowerShell Universal to 2026.3 or later. Version 0.20.0 of the module gets no more fixes.
      It lacks three security fixes: a view with very long lists, data with a very long column name, or a treemap with
      very long names could keep the page busy for many seconds
      ([GHSA-r64w-5r7h-rfjv](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv),
      [GHSA-w7qv-76v5-wjqp](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp),
      [GHSA-hw4h-5vvh-pppc](https://github.com/eizedev/pivotkit/security/advisories/GHSA-hw4h-5vvh-pppc)).
      If your app uses pivotkit-cli or pivotkit-server, update them too ([Two engines](pivot/reports.md#two-engines)).
- **With a store of the app, a reader sees a refusal only when the store throws a text**
  ([Stores](pivot/stores.md)).
    - Who is affected: an app with `New-UDPivotTemplateStore` whose script blocks throw an exception object, such as
      `throw [InvalidOperationException]::new('Not on weekends.')` or `throw $_.Exception`. The reader now sees a general
      text, and the app's log has the message.
    - What to do: throw the text itself: `throw 'Not on weekends.'`. In a `catch`, `throw` alone passes a text on.

### ECharts 0.7 { #echarts }

- **`--psu-chart-font-size` is the text size of the app**, and a chart's sizes follow from it ([Themes](echarts/themes.md#properties)).
    - Who is affected: apps that set it. With `14px`, labels are 13 instead of 14 pixels and titles 18 instead of 21.
    - What to do: nothing, or set a larger value, such as `15px`, to keep labels at 14 pixels.

### Older releases { #older }

The breaks of every release, marked **Breaking:**, are in each module's `CHANGELOG.md`:
[ECharts](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts/CHANGELOG.md),
[Pivot](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot/CHANGELOG.md),
[Event calendar](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar/CHANGELOG.md),
[Perspective](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Perspective/CHANGELOG.md),
[Survey](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey/CHANGELOG.md),
[Media](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Media/CHANGELOG.md),
[Gantt](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Gantt/CHANGELOG.md),
[Tour](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Tour/CHANGELOG.md),
[Barcode](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Barcode/CHANGELOG.md),
[Command palette](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.CommandPalette/CHANGELOG.md),
[ECharts showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/CHANGELOG.md),
[Pivot showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md),
[Event calendar showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/CHANGELOG.md),
[Survey showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey.Demo/CHANGELOG.md),
[Media showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Media.Demo/CHANGELOG.md),
[Gantt showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Gantt.Demo/CHANGELOG.md),
[Tour showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Tour.Demo/CHANGELOG.md),
[Barcode showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Barcode.Demo/CHANGELOG.md),
[Command palette showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.CommandPalette.Demo/CHANGELOG.md).
