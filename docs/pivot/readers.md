---
title: Readers and your app
description: "For app authors: what New-UDPivotReport offers readers and which parameters decide it, with links to pivotkit's reader guide; Source data (-ExportData), tips, and the report's size and layout on the page."
---

# Readers and your app

For app authors: what the report offers your readers, and which parameters decide it.

The report is pivotkit's interface, and pivotkit's guide [Use a report](https://pivotkit.eize.dev/use/)
explains it to readers, one page per task. Link it from your app, or point readers to pivotkit's
[live demo](https://pivotkit.eize.dev/demo/) to try it. This page covers only what the module and your
app decide.

| Readers | pivotkit's guide | What the app decides |
| --- | --- | --- |
| Place fields, read the table | [Fields, zones and the table](https://pivotkit.eize.dev/use/fields/) | Names and descriptions of fields ([Field names and descriptions](fields.md)), `-FieldList`, `-Zones` |
| Sum, count, show as, formats | [Values and formats](https://pivotkit.eize.dev/use/values/) | The start view ([Views](views.md)), `-Locale` |
| Filter, top N, sort | [Filters, top N and sorting](https://pivotkit.eize.dev/use/filters/) | The start view's filters ([Filters in a view](filters.md)) |
| Charts | [Charts](https://pivotkit.eize.dev/use/charts/) | The start view's chart ([Views](views.md)) |
| The rows behind a number | [The rows behind a number](https://pivotkit.eize.dev/use/drill-down/) | `-NoDrillDown`, `-DrillDownExport`, `-ExportData` ([below](#source-data-exportdata)) |
| Save, pick and share views | [Views, saving and sharing](https://pivotkit.eize.dev/use/views/) | Shared views, readers' own views and roles ([Templates, view files and roles](templates.md)) |
| Export and print | [Export and copy](https://pivotkit.eize.dev/use/export/) | Source data with `-ExportData` ([below](#source-data-exportdata)), whether each CSV is also offered unchanged with `-NoUnchangedCsv` ([below](#csv-twice)), the colours ([Themes](themes.md#one-stylesheet-for-echarts-and-the-pivot-report)) |
| Load their own file or paste data | [Load your own data](https://pivotkit.eize.dev/use/load-data/) | `-AllowImport` ([Readers' own files](import.md)) |
| Tips, small screens | [Small screens, menus and tips](https://pivotkit.eize.dev/use/layout/) | `-Tips` (`Off`, or the tip ids to keep), `-FieldInfo`, `-ZoneInfo` and `-SettingInfo` for the "i" explanations, `-Height`, `-Zones` ([below](#size-and-layout)) |
| Ask the report how | [How do I…? Help in the report](https://pivotkit.eize.dev/use/help/) | `-Help`, the questions and their docs links ([below](#the-help)) |

## The help (How do I…?) { #the-help }

The help **How do I…?** is on by default, in English or German after `-Locale`. `-Help More` keeps
it in **More**, `-Help Off` leaves it out. `-HelpTopics` picks the built-in questions, `-HelpQuestions`
adds your own, also with **Show me** on an element of the page by its `-Id`, and `-HelpDocs` points
**Read more in the docs** to your pages. `-HelpLink` sets the help's link **Documentation** below
its list: `Off`, an address, or an address with a text of your own. Without it the link follows
`-HelpDocs`:

| `-HelpDocs` | **Documentation** goes to |
| --- | --- |
| not set | pivotkit's docs |
| `Off` | no link |
| an address | that address |
| a hashtable | no link, as the questions point to your own pages |

The [reference](reference.md#new-udpivotreport) has their rules, and why "How do I save or share a
view?" shows only where `-HelpTopics` names `share`.

```powershell
New-UDPivotReport -Id 'tickets' -Data $tickets -HelpTopics filter, top-n, chart, export -HelpQuestions @(
    @{ Id = 'request'; Group = 'Access'; Question = @{ en = 'Where do I ask for access?'; de = 'Wo frage ich nach Zugriff?' }
       Answer = 'Use the button Request access below the report.'; Show = 'request-access'; ShowText = 'Click Request access.' }
) -HelpDocs @{ 'top-n' = 'https://intranet.example/pivot-top-n' } -HelpLink @{
    Url = 'https://intranet.example/reports/'; Text = @{ en = 'Report handbook'; de = 'Handbuch zu den Berichten' } }
New-UDButton -Id 'request-access' -Text 'Request access' -OnClick { Show-UDToast -Message 'Your request is on its way.' }
```

## Source data (-ExportData)

`-ExportData` adds **Source data** to the Export menu: every row of `-Data`, before filters, grouping
and totals, as a CSV or JSON file. It is off by default. It also gives the drill-down panel its Export
menu. `-ExportDataColumn` keeps these files, and the drill-down panel's copies and files, to the
columns it names (matched without regard to case, checked against the columns of the first row); a
name that is no column of `-Data` is an error, so a typo never widens the export. The explanation of
**All rows as CSV for Excel** then names those columns.

!!! warning "-ExportDataColumn is no access control"
    It narrows two kinds of download, nothing else. The field list, the drill-down panel itself, the
    exports of the result (a reader can place any field) and `$EventData.rows` of `-OnCellClick` still
    carry every column of `-Data`, and the browser holds them all. To keep a column away from readers,
    remove it before `-Data`: `$rows | Select-Object -ExcludeProperty Customer`, or leave it out of the
    SQL query.

--8<-- "examples/source-data-for-readers.md"

What each part hands out:

- **Export** (**Excel workbook**, **CSV for Excel**, **CSV, unchanged**, **HTML report**, **Print**,
  **Chart as image**, **Chart as SVG**): the result shown: groups, totals, the chart.
- **Drill-down**: up to 1,000 rows behind a clicked value (all rows behind the grand total); the panel
  shows every column. Its Export menu (copies and files) is there with `-ExportData`, holding only the
  columns of `-ExportDataColumn`, or with `-DrillDownExport`, holding every column; without
  either it is off. `-NoDrillDown` turns the panel off.
- **Source data**: every row and every column of `-Data`, or only the columns of `-ExportDataColumn`,
  also the rows the filters leave out. Off without `-ExportData`, the default.

All three are rows the browser holds already: its developer tools reach them. Turn Source data on only
where readers may take every row home, and leave columns readers must not have out of `-Data`
([security notes](events.md#security-notes), pivotkit's
[Source data](https://pivotkit.eize.dev/security/#source-data)). **All rows as CSV, unchanged** and the
report's view file (Views, Download view) make the report again with pivotkit's command line:
`pivotkit render <view>.pivotkit.json --data <data>.csv -o report.html`. With `-NoUnchangedCsv`, take
the JSON: `--data <data>.json`.

## Each CSV twice: for Excel and unchanged { #csv-twice }

Export, Source data and the drill-down panel offer each CSV twice. In the Export menu they open under **CSV** and
**All rows**:

| Entry | For | Texts |
| --- | --- | --- |
| **CSV for Excel**, **All rows as CSV for Excel**, **Download CSV for Excel** | a spreadsheet | a `'` before what a spreadsheet could run as a formula: `@anna` becomes `'@anna` |
| **CSV, unchanged**, **All rows as CSV, unchanged**, **Download CSV, unchanged** | a database or another program | as they are |

Source data differs in one more way: for Excel it is written as `-Locale` writes it, `;` and `1234,5` in German,
with `2026-07-03 08:15:00`; unchanged it has `,`, `1234.5` and `2026-07-03T08:15:00` in every language.
The name of an unchanged file ends in `-unchanged`.

`-NoUnchangedCsv` leaves the unchanged entries out; the ones for Excel are then called **CSV**,
**All rows as CSV** and **Download CSV**. Set it where readers open every CSV in a spreadsheet or the
data holds text from strangers, such as a ticket's subject. It is no access control: the texts are in
the browser either way. More: pivotkit's
[CSV for Excel, or unchanged](https://pivotkit.eize.dev/use/export/#csv-for-excel-or-unchanged).

--8<-- "examples/csv-for-excel-only.md"

## Size and layout

The report adapts to its own width, to touch screens and to a low window by itself. The app sets:

- **Height**: By default one screen: the window's height minus 180 pixels for PSU's app bar and a page
  title, between 600 and 1400 pixels. `-Height` sets another one; give it at least 600 pixels where
  readers build reports. `-Grow On` lets the report grow past it when the table would get too small,
  and the page scrolls.
- **Zones open or folded**: In a low report the zones start folded under **Fields in the report**, so
  the table keeps its room. `-Zones Open` or `-Zones Folded` decides it for every height; give
  `-Zones Open` about 700 pixels, or the table gets only a few rows.
- **Light and dark**: The report follows the app's switch and takes PSU's colours. `-Theme Light` or
  `-Theme Dark` pins it. Corporate colours come from the app's stylesheet: [Themes and corporate
  design](themes.md).
- **Several reports on one page**: Each needs its own `-Label`, the name screen readers hear for it.

<details class="note" markdown="1">
<summary>The pixel rules</summary>

| Where | What changes |
| --- | --- |
| A narrow column or a phone | The field list opens as a drawer and the zones stack above the table. The default height is almost the whole window. |
| A touch screen | Every button and menu row is at least 44 by 44 pixels. The toolbar, the tabs and the chips are taller, so the table has about a seventh less room on a phone. |
| Below 600 pixels of height (820 in the narrow layout) | The zones start folded into one line under **Fields in the report**; that heading opens them. A report with no field placed starts with them open unless `-Zones` says otherwise. |
| The open zones | About 150 pixels in the 2×2 grid of a wide report, more where their text wraps. Where the area next to the field list is narrower than 640 pixels, they stand in one column and take about 390. On a touch screen they also stand in one column in an area of about 700 pixels, as on a tablet in landscape, and take about 250. With `-Zones Open`, give the report about 700 pixels or more, or the table gets only a few rows. |
| Open zones in an area narrower than 640 pixels, in a report with a fixed height | In an empty report, and where a reader or `-Zones Open` opens the zones, a zone without a field takes one line without its hint. On a phone, the zones scroll when they leave too little room. |
| Zones that a reader or `-Zones Open` opened, in a report with a fixed height | When they leave the result too little room, **Show table** or **Show chart** stands in its place and folds them, at every width. |
| Inside a fixed size | The report stays inside its height, in a card of a fixed size too: the table scrolls inside it, however small it gets (measured in a 560-pixel `New-UDCard` on PSU 2026.3.4). |
| Containers | Inside `New-UDTabs`, `New-UDCard`, `New-UDStack` and expansion panels it fits its container and grows when a hidden tab is shown. |

</details>
