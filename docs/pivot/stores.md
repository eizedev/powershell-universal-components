---
title: Template stores
description: "Where New-UDPivotReport keeps readers' own views and shared views with -TemplateStore: in the browser, in files on the server, or on your own storage."
---

# Template stores: `-TemplateStore`

A template store keeps the views of the Views menu ([Templates, view files and roles](templates.md)):
readers' own views and the shared views admins publish. Who may publish: [Roles and your own code](roles.md).

## In the browser: `-TemplateStore Browser`

```powershell
New-UDPivotReport -Id 'tickets' -Data $tickets -TemplateStore Browser
```

pivotkit keeps each reader's views in the browser's localStorage (`pivotkit:views:<id>`): only in this
browser on this device, gone when the site's data is cleared, shared with nobody; the menu says so.
Each view names the `-SourceId` it was saved for, and the menu lists those of the report's
`-SourceId` (see [View files](templates.md#view-files) for data that changes per call).
At most 100 views and 500,000 characters. Nothing reaches the server, so nothing needs checking there.

## In files on the server: `New-UDPivotFileTemplateStore`

```powershell
$store = New-UDPivotFileTemplateStore

New-UDApp -Title 'Tickets' -Pages @(
    New-UDPage -Name 'Tickets' -Content {
        New-UDPivotReport -Id 'tickets' -Data (Get-Tickets) -TemplateStore $store -AdminRole 'Administrator'
    }
)
```

Every signed-in reader saves views under My views and finds them on every device. Readers with a role
of `-AdminRole` publish their views as shared views (Publish … as a shared view, asked in a level of the menu) and
delete shared views; everyone else sees shared views read-only. The store keeps view files:

| Path below `-Path` | What |
| --- | --- |
| `users/<hash of the user name>/<name>-<hash>.pivotkit.json` | A reader's own views |
| `shared/<name>-<hash>.pivotkit.json` | The shared views; also usable as a `-TemplatePath` |

- **Where**: without `-Path`, in `pivot-views` next to the PSU repository (`$Repository`, else
  `$env:Data__RepositoryPath`), never inside it: a repository synced with git would pick the files up,
  and PSU watches it. In PSU's Docker image that is `/data/pivot-views` with the repository in
  `/data/Repository` (measured on PSU 2026.2.5 and 2026.3.4). The PSU service account needs to write
  there.
- **Names**: the file name comes from the view's name (lower case, accents dropped, everything else a
  `-`, plus a hash of the name and the report's `-SourceId`), so a name never leaves the folder. A user's
  folder is a hash of the user name: the name itself is not on disk.
- **Saving a name that exists** replaces that view in its file (an upsert): the reader's own view for
  Save and Save as, the shared view for Publish and Save on a shared view. Names match as in pivotkit's Views menu: the same
  characters in the same case after trimming, so `Sales` and `sales` are two views. A report replaces
  the view made for its data, else one that names no data (which then still names none). A view stored
  twice (copied by hand) is left once.
- **Several reports** can share one store: each lists the views made for its data (`-SourceId`) and
  those that name no data, as pivotkit's browser store does; the same name in two reports is two views.
- **Writes**: a new file replaces the old one, under a lock per folder: no half file, no count over the limit.
- **Limits**: `-MaxUserViews` (default 50) and `-MaxSharedViews` (default 200); a save over the limit
  says "At most 50 own views; delete one first." Every stored file is checked again when it is read.
- **Errors of the server** (a folder it cannot write) go to the app's log; the reader reads a general text.
- **Several PSU nodes**: a local folder is per node. Use a folder all nodes share, or a database.

## On your own storage: `New-UDPivotTemplateStore`

For a database, a cache or object storage, `New-UDPivotTemplateStore` takes script blocks that list, save
and delete a view; the module does the rest: [A template store on your own storage](own-store.md), with
examples for SQL Server, Valkey and S3.
