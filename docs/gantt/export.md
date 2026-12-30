---
hide:
  - toc
description: "Export from New-UDGantt: XLSX and CSV with one row per task, and JSON with a fixed structure and a published JSON Schema for scripts and other tools."
---

# Export

`-Export Xlsx, Csv, Json` adds an Export menu. The browser builds the file; nothing goes to the server.
`-ExportFileName` sets its name.

- An export holds the tasks the reader sees: after search and type filter, in the order of the plan. Tasks
  in closed phases are in it.
- XLSX and CSV name the parent and the tasks a task depends on also when the search hides them. JSON leaves
  dependencies on hidden tasks out.
- From the roadmap, it holds the levels the roadmap shows.
- Tasks of phases that were never opened (`-LoadChildren`) are missing. The chart says so.

| Format | Holds |
| --- | --- |
| XLSX | one row per task, with real dates and numbers, the names of the parent and of the tasks it depends on, the columns of `-Fields`, and the details in one column |
| CSV | the same columns; `;` between them where `-Locale` writes a decimal comma, else `,` |
| JSON | the whole structure: types, tasks with fields and details, dependencies, markers and holidays |

## The JSON format

The JSON is made for scripts: its structure is fixed, and a JSON Schema describes it. The address of the
schema stands in the file:
[plan-1.schema.json](https://powershell-universal-components.eize.dev/gantt/plan-1.schema.json).

```json
{
  "$schema": "https://powershell-universal-components.eize.dev/gantt/plan-1.schema.json",
  "version": 1,
  "title": "migration",
  "exported": "2026-12-14T09:30:00.000Z",
  "locale": "en-GB",
  "view": "plan",
  "start": "2026-12-14",
  "end": "2026-12-18",
  "types": [{ "name": "work", "label": "Work" }],
  "tasks": [
    {
      "id": "cluster", "title": "Set up the cluster", "start": "2026-12-14", "end": "2026-12-18",
      "progress": 20, "kind": "task", "type": "work", "parent": null, "fields": { "owner": "Sam Lind" }, "details": []
    }
  ],
  "links": [],
  "markers": [],
  "holidays": []
}
```

- Dates are those you gave: a whole day (`2026-12-14`) or a clock time without a time zone. `end` is the
  last day of the task, and `null` for a milestone. Only `exported` is in UTC.
- `progress` is the one the reader sees: a phase without one of its own has that of its tasks, and a
  milestone has `null`.
- A parent stands before its tasks. A task whose parent is not in the file has `parent: null`.
- Dependencies are in the file when both of their tasks are.

A later version of the module may add a property. The schema at the same address then knows it too, so check
files against the published schema, not a copy. A change that breaks readers of the file gets a new `version` and
a schema of its own, and the old schema stays at its address.

Check a file and read it in PowerShell:

```powershell
$json = Get-Content -Path ./migration.json -Raw
Test-Json -Json $json -Schema (Invoke-WebRequest 'https://powershell-universal-components.eize.dev/gantt/plan-1.schema.json').Content
($json | ConvertFrom-Json).tasks | Where-Object { $null -ne $_.progress -and $_.progress -lt 100 } | Select-Object title, end
```

Next: [Themes and layout](themes.md).
