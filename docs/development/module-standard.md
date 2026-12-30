---
title: Module standard
description: "What every component module offers and brings with it: nine rules, the shared parameter names, and the check that holds a change against them."
---

# Module standard

This page says what every component module offers its readers and app authors. It applies to new
modules at once. Existing modules follow with their normal releases.

A rule applies where it makes sense. [A script](#check-a-module) checks the part of the rules that code
can show. Whether a result is good, a person decides from pictures and on a PSU instance.

## The rules

### 1. The whole library shapes the module

A first version may be small. Its structure is made for everything the library can do.

- A library with a job of its own gets a module of its own. A part goes into an existing module only when it does
  the same job there and adds little to its bundle. Name the choice and its reason in the pull request.
- Before the first build, write an overview: what the library can do, its add-ons, what PSU already
  offers, and what we would add. Use pictures. A maintainer picks from it what the first version contains.
- The overview says for each part of the library whether it gets a parameter, is reached through
  `-Options`, comes later or stays out. In a very large library, list the groups, not every option. It stands in
  the module's `library.json`, so the next person sees it too.
- Commands and code follow the library's own structure, so a new type or view is an addition and not a rebuild.
- What the library already does is used, not built again. A larger part of our own starts as a proposal.
- Leave the library's code unchanged. A test checks the parts of it we use.
- The module works offline, sends no telemetry and needs no paid part.
- Nothing in it belongs to one company or one use case.
- Version, known problems, licence and maintenance: [CONTRIBUTING.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/CONTRIBUTING.md#dependencies).

### 2. Share before you build

- Search `shared/` and the other modules first.
- When a second module needs something, move it to `shared/` and switch the first module in the same change.

### 3. The same job has the same name

A module has three kinds of settings, so names cannot collide:

- **Shared parameters** are ours. Their names are in [Parameters](#parameters), are reserved, and mean
  the same in every module. When the library later brings the same function, our parameter keeps its
  name and meaning and may use the library's function inside.
- **Parameters of the module** cover what app authors often need from the library. They have PowerShell
  names. When the library's own name is reserved, choose a more exact one.
- **`-Options`** takes a hashtable in the library's own names and hands it on unchanged. It reaches
  what has no parameter yet. Values the module needs for its own work are refused with an error.

A new shared parameter goes into the table first. Check its name against PSU's commands and the
libraries in use. A renamed parameter keeps its old name as an alias.

### 4. Good defaults, and a parameter to change them

- The component works and looks good with only its data.
- An app author can change what it does with a parameter.
- Wrong input fails when the app is built, not in the browser. Use parameter sets and validation.

### 5. It fits the app

- Every visible value comes from a CSS token, in light and dark: colours, fonts, sizes, corners, spacing,
  lines, opacity and motion, in stylesheets and in code. This also holds for a value that is used once.
  The tokens' defaults are the one place for fixed values. Shapes and computed steps are no such values
  ([AGENTS.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/AGENTS.md#rules-that-matter-here)).
- Defaults that mean the same in several modules stand once in `shared/css/base-values.css`. `node build/base-values.js`
  writes them into every stylesheet that has the block for them; the older modules follow. A module that needs another
  value declares it below the block with its reason, as the script's header shows.
- The app's stylesheet sets the tokens once for all components.
- One component can look different. The same tokens work on its own element, by a class from
  `-ClassName` or, for a single exception, with `-Style`. Code reads tokens from the component's
  element, not from the page.
- `-Id`, `-ClassName` and `-Style` belong to the outermost element.
- An app needs no `!important` and no selector for the inside of a component. Where it does, a token
  or a parameter is missing: open an issue.
- What changes the layout or leaves a part out is a parameter, not CSS.
- The component can stand alone or inside something else. Its surface is a layer of its own, PSU's
  Paper and not a card with a title. `-NoCard` leaves out surface, frame and outer spacing.
- A colour the app sets is never changed. The module picks a readable text colour only where the app sets none.
- Things that differ look different, and a label or tooltip says what they are.
- After a change to a size or a font, check every view on a phone, a laptop and a very wide screen.
- Before the first release, put the component beside the library's own demo, with similar data and the same size.
  Where the original is better, such as in spacing, a hover effect or a readable label, fix it or say why the
  difference is wanted. The pull request shows both pictures.

**Colours**

- Choose a colour by its job: telling things apart, an amount, two directions, or a status
  ([why](../decisions/0016-a-colour-has-one-job.md)).
- Types and data series take their colours from the shared row in `shared/css/base-values.css`, in its order.
  The row only grows at its end. Eight colours are easy to tell apart. With more types, names or a group
  "Other" have to help.
- A type that needs a fixed colour gets it by name, with `-ColorMap`, not by its position.
- An amount uses light to dark steps of one colour. Two directions, such as a temperature, use blue to red or
  blue to orange, with a neutral middle the app can set. Nothing else gets a gradient.
- Good, warning and bad have shared colours of their own (`--psu-default-status-*` in the same file), always with
  text or a symbol.
- Shapes that show data in a chart, such as bars and slices, have the full colour. The tint is for events and
  tasks in the calendar and the Gantt module.

**Items and marks**

- An item with text, such as an event or a task, has a tint of its colour, a fine border in the full colour
  and the normal text colour.
- A selected item has a solid ring in the accent colour. It must stand out on an item of the same colour too.
- Where the keyboard moves from item to item, its position is a dashed line, so it differs from the selection.
  Buttons and fields keep the solid outline.

A module may differ from the rules for colours, items and marks. Its page on themes says where and why.

### 6. Room to work

- The component fills the width it gets and follows when that changes. Height and width can be set.
- A calendar, a plan, a table or a report has Enlarge (fills the window) and Full screen.
  A single chart, picture or video has Full screen only. Where the browser has no full screen for a part of a page,
  as on an iPhone, the same button may let it fill the window.
- A side panel collapses and its width can be dragged. A panel the reader closed stays closed.
- When space is short, buttons wrap or show only their icon with a tooltip. Then they move into a menu.

### 7. Actions and details in the component

- A click on an entry shows its details. The app decides what they contain and can open its own dialog.
- Actions such as Add sit in the component's own toolbar. The form to add is as good as the form to edit.
- Loading, saving and errors are visible to the reader.
- Everything works with the keyboard, and controls have a name for screen readers.

### 8. Content from others is safe

- Text from data never runs as script or HTML.
- Readers see a short message when a script fails. The details go to the log.
- The docs say how much data the component is made for.

### 9. Complete when it ships

- A demo module with plain PSU around the component, showing it together with other PSU components.
- Live examples on this site and under "Try it live". The first one is simple.
- A themes page that shows both ways: all components of an app, and one component by its class.
- A quick start, and a page that shows how to work with the component, not only its parameters.
- Everything around the component is in English, so the component is too, in every browser. The site sets `-Locale` for
  the live examples, a demo app sets `-Locale en-GB` on each component.
- A film at the top of the module's section in the README, light and dark:
    - It tells one short story from start to result, such as a question and its answer. It is no list of features.
    - It shows the whole window of an app and may start with the command it uses. The app is a file in `examples/`.
    - Where readers only look at the component, pictures are enough. A maintainer decides that.
    - How to record one, and when again: [This site](index.md#this-site).
- Pictures in the README, on the start page and on the module's pages, light and dark:
    - The first one shows at first sight what the module is good for: something PSU does not do out of the box.
    - Each view that opens after a click and belongs to what the module adds has one, such as a gallery in full size,
      a playing video or a panel with details. Rather one picture too many than one missing.
    - What works only in motion, such as a number that rolls, is never the first picture.
    - In the README, on the start page and on the module's overview they show no code and nothing of this site.
      A picture of an app shows its whole window.
- Tests check what the module must do, not how the code happens to work. A new test fails when the
  behaviour it guards is broken on purpose.
- Before the first release: a test on both [supported lines of PSU](../compatibility.md#psu), and independent reviews of security and usability.

## Parameters

These are the names to use. Where a module still has another one, the check lists it.

| Job | Name | Old names kept as alias |
| --- | --- | --- |
| Data | `-Data`, or the name of the entries: `-Events`, `-Tasks` | |
| Load data from a script | `-Load<Entries>`, such as `-LoadTasks` | |
| Change data from outside | `Set-UD<Name>Data`, or `Set-UD<Name>` when there is no data | |
| Click on an entry | `-On<Entry>Click`, with the alias `-OnClick`. `-OnClick` when only one thing can be clicked | |
| Choose the export formats | `-Export Csv, Xlsx, Json` and the formats of the subject, such as `Ics` | |
| Switch the export off | `-NoExport` | |
| Name of the exported file | `-ExportFileName` | `-FileName` (Pivot) |
| Switch a part off | `-No<Part>`: `-NoToolbar`, `-NoPanel`, `-NoEnlarge`, `-NoFullscreen`, `-NoProgress` | `-NoToolbox` (ECharts), `-HideProgress` (Tour) |
| No surface, frame or outer spacing | `-NoCard` | |
| Start with the panel closed | `-PanelCollapsed` | |
| Texts | `-Labels`. English and German are built in | |
| [Language and formats](#language-and-formats) | `-Locale` for all, `-DateLocale` and `-NumberLocale` only where they are needed | |
| Web addresses it may load | `-AllowedUrl` | |
| Options in the library's own names | `-Options` | `-Config` (Perspective) |
| Frame | `-Id`, `-Height`, `-Width`, `-ClassName`, `-Style` | |

### Language and formats

- Without `-Locale`, a component follows the reader's browser. A result that
  readers share or export and that must be the same for all, such as a pivot report, has a fixed default.
- `-Locale` sets the language of the texts and the formats. English and German are there, a language the module lacks shows English.
- `-Locale en-DE` gives an English page British dates and German numbers. Currencies in most browsers and short
  forms such as 1,2M stay English.
- `-DateLocale` and `-NumberLocale` win over `-Locale`. A module takes one only when that is not enough for its app
  authors. A new module decides that when it is built, an existing one when it is changed anyway.
- What the app hands over as text stays as it is. A date, or a time without a time zone, shows as given in every time zone.
- An app sets a value once for all its components of a kind, in the first lines of its script:
  `$PSDefaultParameterValues['New-UDGantt:Locale'] = 'de-DE'`. A parameter on one component wins.

## Start a new module

`./build/New-Module.ps1 -Name Gauge -Description 'Gauges for PowerShell Universal apps.'` creates the module and its
demo module: a small working component that keeps the rules code can check. Then put the library in the place of
its list. The script prints the next steps.

Each component module has a `standard.json` with the state of every rule: `done`, `open`, `unchecked` (nobody
compared it yet) or `not needed` with the reason. Once a version is out, `open` and `unchecked` name an issue.
Set a rule to `done` only after you looked at the built component.

## Check a module

`npm run standard` reads the code of every module and prints each gap with its file and line.
`npm run standard -- Gantt` shows one module. It finds:

- fixed design values in code and stylesheets, outside the tokens' defaults
- tokens read from the page instead of the component
- a command that takes `-Id` but not `-ClassName` and `-Style`, and a parameter with one of the old names above

Two tests look at the rest: `tests/js/module-complete.test.js` finds a module without its pages, live examples, film, pictures,
README section or demo, and a film without its app or its scene, and `tests/powershell/DemoLanguage.Tests.ps1` a component in a demo app without `-Locale`.

The script reads names and values, not intent. A number in a constant with a neutral name, or one that is computed,
passes. A green result also says nothing about how a component looks or feels.

**Known gaps.** `build/standard/list.json` holds what the modules lack today. Each gap counts over all modules, so code
can move to another file or to `shared/`. CI fails when a change adds a gap. When a change closes one, `node build/standard/check.js --update`
lowers the list. A new module starts without gaps.

**Exceptions.** CI also checks a pull request with the script and the list on `main`, so a change cannot add its
own gap to the list. A value that must stay fixed is an exception with a reason in the list. It goes first, in
a pull request of its own. Only a maintainer merges a longer list or a change to the check and its workflow.

**While you work on a module**, run the check before and after. Close the gaps in the code you touch.
The others get an issue.

## When the standard grows

- A new rule is a change to this page. When building a module shows that one is missing, propose it here.
- A rule a script can check gets a check, not more text.
- A check counts only after it was seen to fail: break a module on purpose, run it, and undo the change.
- A new rule is tried on a real module before it counts, by someone who did not write it.
