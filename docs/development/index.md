---
description: "Build and test the modules and this site: Node and PowerShell versions, unit, Pester and browser tests, tests on a PSU instance and against the real pivotkit, and adding a module."
---

# Development

The repository builds one PowerShell module per component. Each module is a React component registered
with PSU and a PowerShell function returning the hashtable PSU renders. Code several modules need - the
bridge to PSU's light/dark theme, column matching, number formats, HTML escaping, CSV/Excel export,
text contrast on fills, data conversion - lives once in `shared/` and is compiled into every module, so
component modules never depend on each other at runtime (each demo module requires its component module).
[AGENTS.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/AGENTS.md) holds the
layout and the rules that keep modules working inside PSU.

## Build and test

Requires Node.js 22.18 or newer 22.x, or 24.11 or newer (Babel 8), and PowerShell 7.4+. CI builds
and runs the unit and browser tests with the latest 22.x. Its Pester job runs all Pester tests with the
latest 24.x, which the pinned pivotkit-server needs ([below](#report-command-against-the-real-pivotkit)).
CI skips the browser tests when only Markdown outside this site changed, and on `main` when they already
passed with the same files. The job `changes` in `.github/workflows/ci.yml` holds the exact rule.

```powershell
npm ci; npm test                                   # JavaScript unit tests
npm run lint                                       # ESLint, as CI runs it
./build/Build-Module.ps1 -Module <Module>          # any folder in modules/; output/<Module>/<Version>
Invoke-Pester -Path ./tests/powershell
```

A change to a component is checked on a PSU instance in a browser - light and dark theme, a narrow and a
wide window, the events it fires - before it is called done; unit tests do not cover rendering.
After a webpack update, run the browser tests and compare in Chromium the CSS rules each module's bundle
adds to the page with those of the bundle before: the bundles use webpack's built-in CSS
(`experiments.css`), which is still experimental.

## This site

The pages are Markdown in `docs/`, built with [Zensical](https://zensical.org/) and the shared design of
[eizedev/brand](https://github.com/eizedev/brand). Each example is defined once, in
`docs/site/examples.ps1`, for the event calendar in `docs/site/examples-eventcalendar.ps1`, whose dates
follow the day of the build, for the survey in `docs/site/examples-survey.ps1`, for the media module in `docs/site/examples-media.ps1`, for the Gantt chart in `docs/site/examples-gantt.ps1`, for the tour in `docs/site/examples-tour.ps1`, for the barcode in `docs/site/examples-barcode.ps1`, and for the command palette in `docs/site/examples-commandpalette.ps1`. `docs/site/Build-Site.ps1` runs each one with the real `New-UDEChart`,
`New-UDPivotReport`, `New-UDEventCalendar`, `New-UDPerspective`, `New-UDSurvey`, `New-UDGantt`, `New-UDTour`, `New-UDBarcode`, `New-UDCommandPalette` or the media module's commands, writes its code and a placeholder into `docs/site/generated/examples/<id>.md`
(pages include it with `--8<-- "examples/<id>.md"`), the props into `examples.json` and builds
`charts.js`, which draws the modules' own components into the placeholders. The reference comes from
the comment-based help the same way.

```powershell
./docs/site/Build-Site.ps1
uv run --with-requirements <brand>/docs-site/requirements.txt zensical build   # into site/
npx playwright install chromium firefox webkit; npm run test:browser
```

The survey form has browser tests of its own, `tests/browser/survey.spec.mjs`. Build its module first, or they are skipped.

The design's stylesheet, its script and the footer come from eizedev/brand (`docs/assets/site.css`,
`docs/assets/image-zoom.js` and `overrides/partials/copyright.html`, not committed): copy them from its `docs-site/` for a local build.
A new example goes into one of these files and is included on the page it belongs to; the build fails for an example that no page includes.
Every page has a `description:` in its front matter: `overrides/main.html` puts it, with the title and
`assets/social-preview.png`, into the page's Open Graph and Twitter card tags. `Build-Site.ps1` writes
`robots.txt` with the sitemap's address from `site_url`.

For AI tools the site also publishes [llms.txt](https://powershell-universal-components.eize.dev/llms.txt)
(the pages by section, with links to their Markdown), `llms-full.txt` (all of them in one file) and a
Markdown file next to each page, written by Zensical's `llmstxt` plugin from the sections of
`[project.plugins.llmstxt.sections]` in `zensical.toml`. A new page goes into `nav` and into exactly one
of these sections; `tests/js/llms-sections.test.js` fails otherwise.

| Part of the site | How it is made |
| --- | --- |
| An example's text | `Text` in `examples.ps1`; parameters (`-View`), commands (`New-UDDynamic`) and variables (`$EventData`) become code. |
| An example as a whole app | `App` in `examples.ps1` (the app's title): the page shows the code once more inside `New-UDApp -Content { }`. |
| Public data in an example | `Invoke-RestMethod` with the real address; the build answers it from the snapshot in `docs/site/data/<host>/<path>` (for an address with a query string, the file `data/Addresses.psd1` names), so it needs no network. `docs/site/Update-Data.ps1` fetches the snapshots again; sources, licences and the attribution each source asks for (`Source` in `examples.ps1`, shown under the example) are in [data/SOURCES.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/docs/site/data/SOURCES.md). |
| The pivot showcase app | Runs the pivot examples of `examples.ps1` and reads the snapshots in `docs/site/data/` (`Addresses.psd1` holds the exact address of a snapshot whose address has a query string); `Build.psd1` of the demo module copies both into it, so a change of an example or a snapshot reaches the app with its next release. |
| What PSU provides | Stubs in `Build-Site.ps1`: the `[Endpoint]` type, `New-UDDynamic` (draws its `-Content`), a signed-in reader with the role `Administrator` (`$User`, `$Roles`) and `$Repository`. |
| The pivot report on a page | Drawn into a shadow root of its placeholder, with the module's stylesheets inside it, so the page's typography stays outside. |
| The lists of a survey form | No server runs `-LoadOptions` here: the build runs each list script once for every answer it can get (`Get-SurveyListAnswer.ps1`), and the page picks the list of the reader's answer. The answers a list depends on must come from fields with options. |
| The searches of a command palette | No server runs `-OnSearch` here: the build runs each search once with an empty text (`Get-CommandSearchAnswer.ps1`), and `src/commandpalette.js` filters the hits by what the reader types, after the time the script took. |
| The drawings and the film of the media examples | Files in `docs/assets/media/`, made for this repository, so they need no licence note. `Build.psd1` of the media showcase app copies them into it. |
| The page a tour explains | An example of the tour module returns several components. `TourExample.ps1` has stand-ins for the PSU ones, `src/tour.jsx` draws them. The build runs a button's `-OnClick` once, and a click on the page sends the commands it gave. |
| Images on a page | The shared design's `image-zoom.js` (eizedev/brand) opens a content image alone in a `<dialog>` after a click: Escape, the close button, a click beside it and back close it. `charts.jsx` gives the examples the class `no-zoom`, so a click on their images stays theirs. |
| The screenshots of the README and the start page (`pivot-weather-*`, `perspective-weather-*`, `perspective-editor-*`), and of the start page alone (`pivot-rows-*`) | `node docs/site/screenshots.mjs <site url>` on the built and served site: the component alone, cut out of the page without the site around it (window 1200 pixels wide, 1440 for the pivot report, density 2), light and dark, into `docs/assets/`. |
| The ECharts showcase screenshots (`screenshot-ticket-report-*`, `screenshot-data-platform-*`, `screenshot-service-review-*`, `screenshot-operations-*`, `screenshot-finance-*`) | `PSU_ECHARTS_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDEChartShowcase` on a PSU instance, light and dark, into `assets/`. |
| The charts of the start page (`screenshot-highlights-*`, `screenshot-job-details-*`) | `PSU_ECHARTS_HIGHLIGHTS_URL=<app url> node docs/site/screenshots.mjs` against an app with the ECharts module's `examples/highlights.ps1` on a PSU instance, light and dark, into `assets/`. |
| The films and the small charts of the README (`readme/*`), and the same films as videos on the pages (`films/*`) | Animated WebP files, 1440 by 900 pixels, light and dark, in `docs/assets/readme/`. The films show the apps in [examples/](https://github.com/eizedev/powershell-universal-components/tree/HEAD/examples), and `docs/site/films/record.mjs` records them: its header says how. Record a film again only when what it shows was rebuilt, so that readers work with the component in a different way. New colours, a changed menu or other content are no reason: the film shows the idea, not the exact look. After a recording, `docs/site/films/video.py` makes the page's video and its poster from the README's file. Check both and the caption on the page: the poster's second stands in `video.py`, which runs again after a change; a page shows it as `docs/gantt/index.md` does. The small charts (`chart-*`) are pictures of cards in the ECharts showcase app. |
| The Pivot showcase screenshots (`pivot-showcase-*`) | `PSU_PIVOT_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDPivotShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The event calendar screenshots (`eventcalendar-month-*`, `eventcalendar-operations-*`) | `PSU_EVENTCALENDAR_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDEventCalendarShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The survey showcase screenshots (`survey-showcase-*`), and its forms alone for the start page (`survey-form-*`) | `PSU_SURVEY_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDSurveyShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The media showcase screenshots (`media-showcase-*`; the README and the start page use `media-showcase-start-*`), its coverflow carousel alone for the README and the start page (`media-carousel-*`), and what a reader sees after a click (`media-video-*`, `media-full-size-*`, `media-compare-*`) | `PSU_MEDIA_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDMediaShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The Gantt chart alone for the README, the start page and its own pages (`gantt-*`), and a page of its showcase app (`gantt-showcase-*`) | `PSU_GANTT_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDGanttShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The tour showcase screenshots (`tour-showcase-*`), also in the README and on the start page | `PSU_TOUR_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDTourShowcase` on a PSU instance, without the panels with its code, light and dark, into `docs/assets/`. |
| The barcode showcase screenshots (`barcode-showcase-*`), also in the README and on the start page, and a code with its menu open (`barcode-save-*`) | `PSU_BARCODE_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDBarcodeShowcase` on a PSU instance, light and dark, into `docs/assets/`. |
| The command palette showcase screenshots (`commandpalette-showcase-*`), also in the README and on the start page | `PSU_COMMANDPALETTE_DEMO_URL=<app url> node docs/site/screenshots.mjs` against `New-UDCommandPaletteShowcase` on a PSU instance, light and dark, into `docs/assets/`. |

## Browser tests on PSU

```powershell
$env:PSU_URL = '<app url>'; npm run test:browser -- tests/browser/psu.spec   # the chart showcase app, all three browsers
$env:PSU_PIVOT_URL = '<app url>'; npm run test:browser -- tests/browser/psu-pivot.spec   # the pivot showcase app
$env:PSU_PIVOT_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-pivot-demo.spec   # New-UDPivotShowcase
$env:PSU_EVENTCALENDAR_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-eventcalendar-demo.spec   # New-UDEventCalendarShowcase
$env:PSU_SURVEY_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-survey-demo.spec   # New-UDSurveyShowcase
$env:PSU_MEDIA_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-media-demo.spec   # New-UDMediaShowcase
$env:PSU_GANTT_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-gantt-demo.spec   # New-UDGanttShowcase
$env:PSU_TOUR_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-tour-demo.spec   # New-UDTourShowcase
$env:PSU_BARCODE_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-barcode-demo.spec   # New-UDBarcodeShowcase
$env:PSU_COMMANDPALETTE_DEMO_URL = '<app url>'; npm run test:browser -- tests/browser/psu-commandpalette-demo.spec   # New-UDCommandPaletteShowcase
$env:PSU_PIVOT_ROWS_URL = '<app url>'; npm run test:browser -- tests/browser/psu-pivot-rows.spec   # a report with -Uri -Source and a pivotkit-server behind it
```

The role tests of the pivot spec run against `examples/templates.ps1` in an app with sign-in:
`PSU_PIVOT_AUTH_URL`, plus `PSU_PIVOT_READER_USER`, `PSU_PIVOT_READER_PASSWORD`, `PSU_PIVOT_ADMIN_USER` and
`PSU_PIVOT_ADMIN_PASSWORD`. Shared helpers: `pivot-menus.mjs` drives pivotkit's menus, `pivot-import.mjs`
drops and picks real CSV and Excel files and records the import worker's messages, `pivot-colors.mjs`
reads the colours of a colour scale on screen and in an exported workbook. Most specs, also those of
the site, collect page errors through `page-errors.mjs`: such a test fails on any of them, except a
request cancelled by Playwright's Firefox itself and one ResizeObserver loop message per test (the file says why).

The demo tests download the files of the page "Report as a file", so that app needs pivotkit's command
line on the PSU server (`-PivotkitPath`). `PSU_PIVOT_DEMO_SERVER_URL` names a second app started with
`-ServerUri` and `-ServerSource` and without sign-in; its page "Rows from a server" must say that it
needs a sign-in.

The pivot tests (`examples/showcase.ps1` of the pivot module deployed as an app) drag a field, export a
workbook, run `-OnCellClick` and `-OnViewChange` on the server, save, refuse and delete a template of
the anonymous user, switch PSU's theme and open the report at phone width. The CSV import test also
checks that PSU serves the module's import worker (`import-worker.<version>.<hash>.js`) and that the
worker reads the file. Where PSU answers 404 for it, the test fails with "PSU serves the worker's
file"; the report itself still works and reads the file on the page.

## Report command against the real pivotkit

`tests/powershell/PivotReport.Tests.ps1` runs `Invoke-UDPivotReport` and `Get-UDPivotSource` against
a stand-in command line and a stand-in server in CI; `PivotUserToken.Tests.ps1` checks the tokens of
`New-UDPivotUserToken` with Node's Ed25519, and `PivotTokenSigner.Tests.ps1` its signer. CI also checks
the user tokens against the real pivotkit-server that `tests/pivotkit-server` pins (on the Node of
[Build and test](#build-and-test)), and fails when those tests did not run. Dependabot proposes new
versions of that server; such a pull request fails `tests/js/compatibility.test.js` until the tested
version on the compatibility page moves with it. Locally, these tests are opt-in:

```powershell
$env:PIVOTKIT_TEST_CLI = '1'          # the pivotkit command line on the PATH (npm install --global pivotkit-cli)
$env:PIVOTKIT_TEST_URL = 'http://127.0.0.1:3333/api/v1'; $env:PIVOTKIT_TEST_TOKEN = '<token>'   # a pivotkit-server whose token may send data (policy.data)
$env:PIVOTKIT_TEST_LINK_SOURCE = 'sales'; $env:PIVOTKIT_TEST_LINK_ROWS = 'Region'   # -AsLink: an open source of that server (output.dir set) and a field of it
Invoke-Pester -Path tests/powershell/PivotReport.Tests.ps1
npm ci --prefix tests/pivotkit-server --ignore-scripts   # the server CI uses; or a pivotkit checkout's packages/pivotkit-server
$env:PIVOTKIT_TEST_SERVER = (Convert-Path tests/pivotkit-server/node_modules/pivotkit-server/bin/pivotkit-server.js)   # New-UDPivotUserToken: the test starts this server on loopback
Invoke-Pester -Path tests/powershell/PivotUserToken.Tests.ps1
```

## Adding a module

What a module offers and brings with it: [Module standard](module-standard.md). What the repository needs
for a new one: [Adding a module](https://github.com/eizedev/powershell-universal-components/blob/HEAD/CONTRIBUTING.md#adding-a-module).

How to contribute: [CONTRIBUTING.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/CONTRIBUTING.md).
