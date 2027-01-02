---
title: Security
description: What runs on the PowerShell Universal server and what in the browser, what the modules treat as untrusted, and which network requests they make; with links to each module's security notes.
---

# Security

For app authors and PSU admins who decide what an app may show and do. Each module's page has the
details; how to report a vulnerability is in
[SECURITY.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/SECURITY.md).

## What runs where

| Where | What |
| --- | --- |
| PSU server, in the app's PowerShell | the module's commands: they convert the data, read files the app names (themes, view files, template stores) and return what PSU sends to the browser |
| Browser | the module's JavaScript bundle, served by PSU: it draws the component, filters, exports and copies from the rows it got; a survey form keeps the reader's answers there until a script gets them |

Every row in `-Data` reaches the browser, with every column. Select what a reader may see first
(`Select-Object`, the SQL query). The bundles bring their libraries along and load no code from
elsewhere.

## What the modules treat as untrusted

- the data (`-Data`): the components show its values as text and never run them as HTML or code
- what comes back from the browser: a view from a link, the address bar or a save, and `$EventData`
  (a component checks no rights: the app's script does)
- the content of a survey definition: its HTML is shown without scripts, forms and styles, and its
  expressions are read by SurveyJS, never run as code. Still, take definitions only from people you trust: one can
  read `-Context` and send GET requests as the reader ([What a definition may do](survey/schema.md#what-a-definition-may-do))
- view files, from `-TemplatePath` or a template store
- a file or pasted data a reader loads into a pivot report (`-AllowImport`)
- the request headers the pivot module takes the origin of a view file's `$schema` from

What the modules trust because it comes from the app author, such as `-Options` or a theme, and
what is not a vulnerability by design:
[SECURITY.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/SECURITY.md#scope).
A PSU secret with the pivot module's signing key lets any script that reads it sign a pivotkit-server
token for any user, within the issuer's scopes
([a token for the signed-in user](pivot/server-sign-in.md#a-token-for-the-signed-in-user)).

## CSV export

A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@` as a formula, and may split a text at a
comma, a semicolon, a `|`, a tab or a line break. The CSV export of the ECharts, Event calendar
and Gantt modules writes a `'` where a text could run as a formula:

- before a text that starts with `=`, `+`, `-`, `@`, a tab or a carriage return, but not before a number such as `-5` or
  `+49 30 1234567`. A list line `- Milk` and a name `@anna` get one too;
- inside a text, before a `=` after another separator than the file's own, and before a `+`, `-` or `@` there when a function, another
  program or file, or a sheet written with `!` follows, also in a later column of the row. `Anna; +49 30 1234567` stays as it is;
- at the end of a text in double quotes that ends with a line break or another separator than the file's own. The only
  value of a row gets it only when it holds a line break;
- before a first title that starts with `sep=`, which a spreadsheet takes for the file's separator.

A text with the file's own separator stands in double quotes. A spreadsheet that is told to ignore them, or to
split at another character such as a blank, can still find a formula.

Number columns stay numbers; a text there that is no number, such as `0x1F`, or an integer with more than 15 digits stays text. Both exports leave out invisible characters that change the text direction. The
XLSX export keeps the texts above as they are. It leaves out characters the format does not allow and cuts a text at 32,767 characters,
the most an Excel cell holds.

## Network requests

- **ECharts** makes none: neither its commands nor its bundle request anything.
- **Pivot** makes requests from the PSU server only, to addresses the app's script names: a
  `-Schema` address, a pivotkit-server and its token endpoint
  ([Network requests](pivot/events.md#network-requests)).
- **Event calendar** calls only its app's own script blocks (events, `-LoadEvents`, `-DetailContent`); links in
  the detail panel open when a reader clicks them.
- **Perspective** makes none, except the base map tiles of the map charts a reader can pick in the
  editor, which the browser loads from map tile servers
  ([Security notes](perspective/events.md#security-notes)).
- **Survey**: the browser loads the lists, pictures and videos a definition names, from the PSU server and from the
  addresses in `-AllowedUrl` only; an allowed server may redirect a picture or a video elsewhere
  ([What a definition may do](survey/schema.md#what-a-definition-may-do)). A form built with the commands calls only
  its app's own script blocks.
- **Media**: the browser loads the pictures, videos and subtitles the app names, from any server unless
  `-AllowedUrl` limits it; an allowed server may redirect elsewhere ([Where pictures may come from](media/pictures.md#where-pictures-may-come-from)). The
  commands and the bundle request nothing else. The video player's right-click menu has a link to `videojs.org`, which
  opens only when a reader clicks it.
- **Gantt** calls only its app's own script blocks (events, `-LoadTasks`, `-LoadChildren`, `-DetailContent`); links in
  the detail panel open when a reader clicks them.
- **Tour** calls only the PSU server. An app's own `-Content` can load more, such as pictures.
- **Barcode** draws in the browser, and no content of a code leaves it. The browser loads a `-Logo` from the PSU server and from the
  addresses in `-AllowedUrl` only; an allowed server may redirect elsewhere.
- **Command palette** calls only its app's own script blocks (`-OnSearch`, `-OnClick`); a link in it opens when a reader chooses it.
- **The showcase apps**, from the PSU server: the ECharts showcase's Public data page calls five public
  web services ([ECharts showcase](demo.md)); the Pivot showcase only when its Live data switch is on
  ([Pivot showcase](pivot/demo.md#public-data-offline-or-live)); the event calendar, survey, media, Gantt, tour and barcode showcases make none, and the command palette showcase asks
  the API of GitHub only when a reader chooses Newest PowerShell.

## Each module

- [ECharts: security and limits](echarts/security.md)
- [Pivot: events, security and limits](pivot/events.md#security-notes)
- [Event calendar: security](eventcalendar/events.md#security)
- [Perspective: events, security and limits](perspective/events.md#security-notes)
- [Survey: security](survey/events.md#security), [what a definition may do](survey/schema.md#what-a-definition-may-do)
- [Media: where pictures may come from](media/pictures.md#where-pictures-may-come-from)
- [Gantt: security](gantt/events.md#security)
- [Tour: security](tour/events.md#security)
- [Barcode: security](barcode/use.md#security)
- [Command palette: security](commandpalette/search.md#security)
