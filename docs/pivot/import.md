---
title: Readers' own files
description: "New-UDPivotReport -AllowImport: readers load a CSV, TSV, JSON or Excel file or pasted cells into the report, read in the browser and never uploaded; views per file, -OnDataLoad, -ImportLimit, how it works with -SourceId, -TemplateStore and the events."
---

# Readers' own files

`-AllowImport` lets readers pivot a file of their own next to the app's data: they drop it onto the
report or pick it under **Data**, **Load data…**, check a preview and load it. They can also paste
data: cells copied in Excel, Google Sheets or LibreOffice, lines of a CSV or text file, or a JSON
list, with Ctrl+V (Cmd+V on a Mac) on the report or under **Data**, **Paste data…**. Pasted data opens
the same preview and is then handled like a file named "Pasted data" ("Eingefügte Daten" in German),
also for its views: a later paste with the same columns finds them. A view or a link pasted on the
report loads nothing; the report says to open it under Views.
The file or pasted data is read in the browser; nothing is uploaded, the server never sees its rows, and after a
reload the app's data is back.

```powershell
# the app's data, and the reader's own file next to it
New-UDPivotReport -Id 'tickets' -Data $tickets -AllowImport

# no data of the app: the report asks for a file ("Load data to start")
New-UDPivotReport -Id 'own-data' -Data @() -AllowImport -TemplateStore Browser
```

| Format | Files |
| --- | --- |
| CSV, TSV, text | `.csv`, `.tsv`, `.txt`, `.tab`: commas, semicolons, tabs or vertical bars; German or English numbers and dates; the encoding from the byte order mark, else UTF-8 or Windows-1252 |
| JSON | `.json`: a list of records, or a table under a property |
| Excel workbook | `.xlsx`: one sheet at a time, picked in the preview; dates from the cell formats, the values Excel saved (never formulas; the preview counts those saved without a result, which are empty). `.xls`, `.xlsb`, workbooks with macros and password-protected ones are refused with what to do, and so are damaged ones. |

What readers see - the Data menu, the preview with a type per column, the notes, the bar that says what
was loaded with **Show fields** and Undo, and **Back to original data** - is described on pivotkit's page
[Load your own data](https://pivotkit.eize.dev/use/load-data/); what the readers do with a
file on [Loading files](https://pivotkit.eize.dev/reference/import/). The pivot demo's page
"Your data" ([Showcase app](demo.md#your-own-data)) is a report with `-AllowImport` and no data of its
own.

## When the report is drawn again

PSU mounts the report anew on its light/dark switch and when the page draws it again
(`Sync-UDElement` on a `New-UDDynamic` around it, such as the demo's language switch). The loaded
file stays: pivotkit keeps it per report key (the report's `-Id`, or the key the module derives
without one) in the browser tab's memory, with its view and its Undo steps, and shows it again when
the report is mounted over data of the app with the same columns (names and types) and the same
`-SourceId`; other rows do not matter. `-OnDataLoad` hears `restore`. Nothing of it goes into browser
storage: a reload or another tab shows the app's data again. It stays while the tab is open, also
when the reader moves to another page of the app and back. After **Back to original data** (or Undo
of the load) nothing is kept, and the next mount shows the app's data with its view. pivotkit keeps
the files of at most four reports at once; the one written longest ago goes first.

Give every report with `-AllowImport` an `-Id` of its own in the app: two reports with the same
`-Id` (on two pages, or in a loop without `-Id`, where the module derives the same key) and the same
columns share what pivotkit keeps, so one would show the other's file.

## What stays in the browser

While a file's data is shown, the report keeps it away from the server and from what describes the
app's data:

| Part | While a file is shown |
| --- | --- |
| The view | Stays out of the address bar and the tab's `sessionStorage`; `Get-UDElement` and `-OnViewChange` keep the view of the app's data. **Back to original data** (or Undo back to it) shows that view again and reports it, also after more loads than Undo keeps. A `-View` the server sets meanwhile (`Set-UDElement`) waits for the app's data. |
| `-OnCellClick` | Does not run: its `$EventData` would carry rows of the file. The panel with the source rows still opens. |
| Saved views | Go to the browser's store, per file (below), never to `-TemplateStore` or `-OnSaveTemplate`. The app's shared views stay in the Views menu (a view for fields the file lacks says which parts it leaves out); the reader's own views of the app's data on the server are left out of "My views" until the app's data is back. |
| `-OnDataLoad` | Runs: it says that the data changed and names the file and its columns, never a value of the file. |

## Views per file

pivotkit names a loaded file's data by its name and a hash of its name and column names in their
order (`tickets.csv#0123456789abcdef`; the rule: pivotkit's
[How a loaded file is named](https://pivotkit.eize.dev/reference/import/#how-a-loaded-file-is-named),
the module's other ids: [how ids and names are built](ids.md#ids)). Views a reader saves while the file is shown carry that id and
are kept in the browser's store (`localStorage`, the store of `-TemplateStore Browser`, under the
report's `-Id`): the Views menu offers them when the same file is loaded again (same name, same
columns), not for another file and not for the app's data. A file with the same name and other or
reordered columns is other data.

| Setting | The app's data | A loaded file |
| --- | --- | --- |
| `-SourceId` (default `-Id`) | names the app's data in view files, links and the store | not used: the file's own id |
| `-TemplateStore Browser` | the reader's views of the app's data, in the browser | the reader's views of the file, in the browser |
| `-TemplateStore` with a store, `-OnSaveTemplate` | the reader's views on the server | in the browser instead: the server never has the file to apply them to |
| `-Templates`, `-TemplatePath`, shared views | offered | offered too: a shipped view fits a file with the same columns, such as a monthly export of the same table |

Views saved for a file stay in that browser only. The store holds at most 100 views and 500,000
characters per report, for the app's data and all files together. It is the browser's `localStorage`
of the PSU server's address, which every app on that server shares: its pages can read the names of
the files and views kept there.

## `-OnDataLoad` { #ondataload }

Runs on the server after the data shown changed. It only reports: pivotkit does not wait for the
server, so it cannot refuse a file.

| Key | What |
| --- | --- |
| `cause` | `load` (a file or pasted data), `original` (the app's data again), `undo`, `redo`, `restore` (the report was drawn again and shows the file it had) |
| `source` | `id`, `name` of the data shown: the file's, or the report's `-SourceId` and `-SourceName` |
| `file` | `name`, `size` (bytes), `type` of the file shown; for pasted data the name "Pasted data" after `-Locale` (or `dataImport.pastedName` of `-Labels`) and `text/plain` or `application/json`; `$null` for the app's data |
| `pasted` | `$true` while the data shown is pasted data (also on `undo`, `redo` and `restore`), `$false` for a file and for the app's data: tells pasted data from a file without matching its name |
| `sheet` | the sheet of a workbook, else `$null` |
| `rows`, `columnCount` | the size of the data shown |
| `columns` | the first 200 columns: `name`, `type` (`string`, `number`, `date`, `boolean`) |
| `notes` | the codes of the readers' notes (`ENCODING`, `SEPARATOR`, `ROWS_EMPTY`, ...) |

```powershell
New-UDPivotReport -Id 'tickets' -Data $tickets -AllowImport -OnDataLoad {
    if ($EventData.pasted) {
        Write-Information ('{0} pasted {1} rows' -f $User, $EventData.rows)
    } elseif ($EventData.file) {
        Write-Information ('{0} loaded {1}: {2} rows' -f $User, $EventData.file.name, $EventData.rows)
    }
}
```

No value of the file is sent. Its name, its sheet and its column names are: the browser cuts each to
256 characters, replaces line breaks and other control characters with spaces and sends the first
200 columns. These come from the reader's file, and the endpoint takes whatever a client posts, so
the server checks them like any user input: type and length before storing them, never in a path,
a query or `Invoke-Expression`, and shown as text. Leave `-OnDataLoad` out where even the names of a
reader's files must not reach the server.

## Large files and the import worker

CSV, TSV, text and JSON files are read in a Web Worker, so the page stays responsive: the module's
build makes pivotkit's worker a file of its own (`import-worker.<version>.<hash>.js`, about 31 KB),
which PSU serves next to the bundle; each installed module version (x.y.z) has its own. Where a
worker cannot start - a Content-Security-Policy without `worker-src 'self'`, a browser without
workers - pivotkit reads the file on the page, with progress and Cancel. Excel workbooks are always
read on the page (the plugin is code of the page, never of the worker); it starts no worker of its
own and needs no `blob:`.

The readers check pivotkit's limits before the expensive steps and refuse a file over one with a
message that names it. While the preview is open the browser holds the file's table; a CSV of
1,000,000 rows and 5 columns took about 650 MB more memory in pivotkit's own measurement (Node, not a
browser; approximate).

## Limits: `-ImportLimit` { #limits }

`-ImportLimit` raises or lowers these limits for the files readers load into a report; keys left
out keep pivotkit's defaults. The app's `-Data` keeps pivotkit's own limits, so a limit for files
may be lower or higher than what the app's data gets. The keys and their defaults: `fileBytes`
(100 MiB), `rows` (1,000,000), `columns` (1,000), `importCells` (10,000,000), `textLength` (32,767),
`repeatedText` (512,000,000), `archiveEntries` (10,000) and `unpackedBytes` (500 MiB). Longer text than
`textLength` is cut; a file over another limit is refused with a note that names the key and tells the reader to ask the people who run the app.

<details class="note" markdown="1">
<summary>What each key counts</summary>

| Key | Default | Counts |
| --- | --- | --- |
| `fileBytes` | 104,857,600 (100 MiB) | Bytes of a file, before a byte is read. |
| `rows` | 1,000,000 | Rows of a loaded table, as they are read. |
| `columns` | 1,000 | Columns of a loaded table. |
| `importCells` | 10,000,000 | Rows x columns of a loaded table, as the rows are read; for a workbook also its different texts and cell formats, as they are unpacked. |
| `textLength` | 32,767 | Characters of one value (Excel's cell limit); longer text is cut, with a note. |
| `repeatedText` | 512,000,000 | Characters the cells of a workbook add by naming a text again that the file holds once. |
| `archiveEntries` | 10,000 | Parts of an Excel workbook (an `.xlsx` is a ZIP), before anything is unpacked. |
| `unpackedBytes` | 524,288,000 (500 MiB) | Bytes the parts of a workbook unpack to, before anything is unpacked. |

</details>

```powershell
# exports of up to 250 MB and 2,000,000 rows; workbooks that unpack to up to 1 GB
New-UDPivotReport -Id 'own-data' -Data @() -AllowImport -ImportLimit @{ fileBytes = 250MB; rows = 2000000; importCells = 20000000; unpackedBytes = 1GB }
```

A report with smaller limits for files: a file over 1 MB or 200 rows is refused, while the app's
own 300 rows show:

--8<-- "examples/readers-files-with-smaller-limits.md"

`-ImportLimit` needs `-AllowImport`. The keys are matched without regard to case, each value is a
whole number of at least 1 (`250MB`, `2GB` and `2e6` are fine); an unknown key or another value is
an error that names it, when the page is built. A file of more rows than `importCells` allows for its
columns stops at that limit even below `rows`, so raise both for a larger table; a larger workbook
usually needs `unpackedBytes` raised too. A higher `importCells` or `columns` also lets a workbook hold
more different texts and cell formats. While a file is shown, its views, results and exports run
with these limits as well; **Back to original data** goes back to the app's. pivotkit's
[limits](https://pivotkit.eize.dev/concepts/limits/#limits) explains every limit and why the defaults
are what they are. Higher limits cost the reader's browser memory and time: the measurement above
grows with the rows and columns.

## Security

- The file is read by the reader's browser with pivotkit's readers; the server gets no byte of it.
  Values show as text, never as HTML, and a CSV for Excel guards against formulas ([Each CSV twice](readers.md#csv-twice)).
- Workbooks are refused before anything is parsed when they hold macros, are encrypted, would unpack
  to more than the limits allow (a ZIP bomb) or declare a document type or entities in their XML.
  A workbook's different texts and cell formats count against `importCells` while they are unpacked,
  so a small workbook that names millions of them is refused instead of filling the browser's memory.
- The Excel reader (pivotkit-xlsx with fflate) is part of the module's bundle and
  loads only when the first workbook is read. No code is loaded from elsewhere.
- `-OnDataLoad` sends file and column names (above); every other event keeps to the app's data.
