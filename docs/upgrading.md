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

### Pivot 0.20 { #pivot }

- **Pivot needs PowerShell 7.6 or later**, before 7.4 ([when the lowest versions rise](compatibility.md#lowest-versions)).
    - Who is affected: an app in a PSU environment with PowerShell 7.4 or 7.5. The module does not load there.
    - What to do: read `$PSVersionTable.PSVersion` in the app's environment. If it is lower than 7.6, choose or
      install an environment with 7.6 or later before you update.
- **Pivot: the script blocks of `New-UDPivotTemplateStore` run as copies**, one per call, with the variables and
  functions of the app they name, taken when the store is made
  ([What a script block sees](pivot/own-store.md#script-blocks)).
    - Who is affected: an app with a store of its own whose script blocks use a variable or a function the app
      sets after it made the store, keep a value in a `$script:` or `$global:` variable between calls, find
      variables or functions by a name made at run time, make an object of an app's class with `New-Object`,
      or use a module only the app script imports by its path. Also an app that makes a store for each page,
      one whose blocks write to a hashtable, list or object of the app (a warning names the plain cases), and code that
      reads `Get`, `Save`, `Delete` or `Publish` of the store object, which are gone.
    - What to do: make the store once, after the variables and functions it uses. Keep values between calls in
      a `ConcurrentDictionary`, with a key of its own for each reader. Write the names out, use
      `[Class]::new()`, and import the module inside the block.
- **Pivot: `New-UDPivotTemplateStore` stops with an error** when a script block uses something of the app that
  cannot be copied ([the list](pivot/own-store.md#script-blocks)). Most stores need no change.
    - Who is affected: script blocks that use an object with methods written in PowerShell or a static method
      of such a class, or a script block kept in a `ConcurrentDictionary` or a synchronized hashtable. Also a
      store made in a page's content whose blocks read a variable PSU sets for each reader, such as `$User`;
      one made in the app script gets `$null` and a warning.
    - What to do: start the app and follow the error or warning. Make such an object inside the block, or mark its
      class with `[NoRunspaceAffinity()]`. Keep script blocks in variables, hashtables, arrays, lists or objects.
      The reader is `$Request.User`.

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
[ECharts showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.ECharts.Demo/CHANGELOG.md),
[Pivot showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Pivot.Demo/CHANGELOG.md),
[Event calendar showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.EventCalendar.Demo/CHANGELOG.md),
[Survey showcase app](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey.Demo/CHANGELOG.md).
