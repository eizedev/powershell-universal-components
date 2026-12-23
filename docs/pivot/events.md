---
title: Events, security and limits
description: "The events of New-UDPivotReport ($EventData of -OnViewChange, -OnCellClick, -OnSaveTemplate, -OnDeleteTemplate, -OnPublishTemplate), security notes, size and limits."
---

# Events, security and limits

## Events

Every event runs a script block on the server with `$EventData`:

| Parameter | When | `$EventData` |
| --- | --- | --- |
| `-OnViewChange` | The reader changed the view and paused for 0.6 seconds | `view` (an object), `json` (the same as JSON text) |
| `-OnCellClick` | A click (or Enter) on a value in the table; on a chart point, **Show the rows** in its menu or a double click | `row`, `col` (the key paths), `rowFields`, `colFields`, `filter` (one `@{ field; value }` per level, rows first), `valueField`, `value`, `text` (as shown), `count` (source rows), `rows` (the first 100 of them) |
| `-OnSaveTemplate` | The reader saves the view: Save as… under a new name, or Save and a confirmed Save as under the name of one of their views (replace that view) | `name`, `view`, `json`, `scope` (`user`) |
| `-OnDeleteTemplate` | The reader deletes a template and confirmed it | `name`, `scope` (`user` or `shared`) |
| `-OnPublishTemplate` | A reader with a role of `-AdminRole` publishes one of their views as a shared view, or saves a loaded shared view (Save: replace that view) | `name`, `view`, `json` |
| `-OnDataLoad` | With `-AllowImport`: the data shown changed (a file or pasted data loaded, the app's data again, Undo or Redo of one of those, the file shown again after PSU drew the report anew) | `cause`, `source`, `file`, `pasted`, `sheet`, `rows`, `columnCount`, `columns` (the first 200), `notes` (codes) - never a value of the file ([Readers' own files](import.md#ondataload)) |

While a reader's file is shown (`-AllowImport`), `-OnViewChange` and `-OnCellClick` do not run and
saving goes to the browser: they keep to the app's data ([what stays in the browser](import.md#what-stays-in-the-browser)).

With `-TemplateStore` the module registers the three template events itself
([Templates, view files and roles](templates.md)).

```powershell
New-UDPivotReport -Id 'tickets' -Data $tickets -OnCellClick {
    $where = ($EventData.filter | ForEach-Object { '{0} = {1}' -f $_.field, $_.value }) -join ', '
    Show-UDToast -Message "$($EventData.count) tickets ($where)"
}
```

A grouped date has its group as value: `202605` for May 2026 by month, `2026` by year. The panel with
the source rows opens at every click on a value and at **Show the rows**; `-NoDrillDown` turns it off,
`-OnCellClick` still runs. With `-NoDrillDown` and without `-OnCellClick`, **Show the rows** in a chart
point's menu does nothing.

A click on a bar, a point or a heatmap cell opens a small menu at it: **Show the rows**, then
**Only …** and **Without …** to filter by its item. `-OnCellClick` runs at **Show the rows** or at a
double click, not at the click that opens the menu. On a phone or tablet the second tap opens the menu.
A pie or donut slice opens a menu with **Only …** and **Without …** only; a treemap tile opens none.
Neither runs `-OnCellClick`.
Filtering from the menu is a view change (`-OnViewChange`).

`-OnViewChange` can keep the reader's layout, for example for the session:
`$Session:PivotView = ConvertFrom-UDPivotView -InputObject $EventData.json`, then `-SavedView $Session:PivotView`
when the page is built again (not `-View`: `$Session` is shared by all tabs of a browser, see
[several tabs](saved-view.md)). Saving, publishing and deleting
templates: [Templates, view files and roles](templates.md).

## Security notes

- All rows go to the browser, and readers can see every column in the field list and the drill-down:
  select the columns a reader may see first (`Select-Object`, the SQL query). `-ExportData` makes
  every row a download (Export, Source data) and gives the drill-down panel its Export menu;
  `-ExportDataColumn` limits both to the columns it names. `-DrillDownExport` gives the drill-down
  panel its Export menu without Source data, with every column ([Source data](readers.md#source-data-exportdata)).
- `$EventData` comes from the browser: treat it as user input. Check views with
  `ConvertFrom-UDPivotView` before storing them, never build file paths or queries from names or values
  without checking them, and never pass any of it to `Invoke-Expression`.
- Who may change shared views is decided on the server: `-AdminRole` with a template store checks
  `$Roles` of every save, publish and delete event; the browser only hides what a reader may not do.
  In your own `-OnPublishTemplate` and `-OnDeleteTemplate`, check `$Roles` yourself
  ([Templates, view files and roles](roles.md#who-may-change-shared-views-adminrole)).
- View files from `-TemplatePath` and a store are read as untrusted input: size, depth, version and the
  view are checked, and a file that does not pass is left out.
- Copying (Copy table, Copy data as JSON, the drill-down's Copy) works without the browser's Clipboard
  API, which browsers offer only on https: over plain http pivotkit uses the older copy command
  (measured in Chromium, Firefox and WebKit on PSU 2026.3.4 over http). Where a browser refuses it,
  the report says "This page does not allow copying. Download a file instead."
- The reader's view, filter values included, is written into the address bar
  ([views](views.md#the-start-view-view)): it is in the browser history and in a copied link, and PSU
  sends the page address with its requests. `-NoAddressBar` keeps it out for sensitive data. A view
  from a link is checked like every other view.
- Views are data. The report checks them against the data and runs nothing from them; formats are
  names, not code. The table and the drill-down show values as text, never as HTML, and so are field
  labels and descriptions; a description's link must be `https://`.
- A `-SchemaUrl` path gets its origin on the server from the request's `Origin`, page address or
  `Referer` header ([the `$schema` of a view file](schema.md#the-schema-of-a-view-file-schemaurl)).
  A reader controls these headers. A view the reader saves for themselves can then name another host
  in `$schema`. A shared view of a template store never takes its origin from them.
  The module takes only a plain http or https origin, and nothing in pivotkit fetches it. To use no
  header at all, set the default to an https address.
- `-Schema` with a URL is fetched by the server (https only, 15 seconds, at most 1 MB), never by the
  browser; pass only addresses you trust, never one a reader typed. `-ChartOptions` is plain JSON:
  pivotkit drops options that are markup or addresses.
- Exports and copies are made in the browser from what the reader sees; nothing is sent to a server. Print
  runs from a frame sandboxed without scripts. A CSV for Excel guards against formulas in texts. The
  unchanged CSV does not; `-NoUnchangedCsv` leaves that entry out ([Each CSV twice](readers.md#csv-twice)).
- `-AllowImport` reads a reader's file in the browser; no byte of it goes to the server. Only
  `-OnDataLoad` sends something about it: the file's name, size and type, whether it was pasted, its
  sheet and column names ([Readers' own files](import.md#security)).
- The report loads nothing from the internet.
- A PSU secret with the signing key of `New-UDPivotUserToken` lets any script that reads it sign a
  token for any user, within the issuer's scopes
  ([a token for the signed-in user](server-sign-in.md#a-token-for-the-signed-in-user)).

## Network requests

pivotkit's [network requests](https://pivotkit.eize.dev/security/#network) lists every request
pivotkit can make. In a PSU app, the report in the browser makes none of its own: PSU serves its code
and the import worker, and the app passes the rows.

The module itself makes these requests, all from the PSU server, never from the browser:

- `-Schema` with an `https://` address: the server fetches the schema (15 seconds, at most 1 MB, kept
  10 minutes per runspace).
- `Invoke-UDPivotReport -Engine Rest`, also with `-AsLink`: one request to pivotkit-server.
- `Get-UDPivotSource`: `GET /sources` of pivotkit-server.
- `New-UDPivotReport -Uri -Source`: `POST /sources/records` of pivotkit-server on every render, and
  `GET /sources` first when the page has a query string
  ([rows from a server](server-rows.md)). With a view's name in `-View`, then
  `GET /sources/{id}/views/{name}` ([a view of the server](links.md#start-with-a-view-of-the-server)).
- `-Credential` with `-TokenUri`: the OAuth token endpoint, before the request to pivotkit-server.
- The demo module's **Live data** switch: the public APIs of endoflife.date and Open-Meteo. It is off
  by default ([the demo](demo.md#public-data-offline-or-live)).

Each goes only to an address the app's script names. The requests to pivotkit-server and to the token
endpoint follow no redirect, so a token never goes to another host.

## Size and limits

The module's bundle is about 2.1 MB, 655 KB with gzip (pivotkit, the parts of Apache ECharts the
chart uses, drag and drop, the readers of `-AllowImport` with the Excel reader);
the browser downloads it once and caches it. The pivot runs in the browser: tens of thousands of rows
stay fast (measured by hand on one laptop: about a tenth of a second to read 100,000 rows once, a frame
or two for a change of the view);
the limit is what the server sends and the browser holds. A layout with more cells than the table can
show says so instead of drawing them. ECharts, the menus, drag and drop, the Excel export and the HTML report are set up on first use;
they are all in the module's one bundle, with the German texts and the tips, so a German report
renders in German from the first frame and needs no request of its own. The one file next to it is the small import worker of
`-AllowImport` ([Large files and the import worker](import.md#large-files-and-the-import-worker)), which PSU serves like the bundle and the browser loads only when a
reader's CSV or JSON file is read.

A file a reader loads is bounded by pivotkit's limits (100 MiB, 1,000,000 rows, 1,000 columns,
10,000,000 cells, 500 MiB unpacked for a workbook), which `-ImportLimit` changes per report for
loaded files only ([Readers' own files](import.md#limits)).
