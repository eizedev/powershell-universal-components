# AGENTS.md

Custom components for PowerShell Universal (PSU) apps, one PowerShell module per component, built
from one repository. Each module is a React bundle plus a PowerShell module that returns the
hashtable PSU renders; see [README.md](README.md) and [PRODUCT.md](PRODUCT.md). Accepted records in
[docs/decisions/](docs/decisions/index.md) are binding.

## How we build

The modules form one product. Judge code, tests, docs and these rules as a whole.

- **Look at the whole.** Before and after a change, read the whole files, pages and flows it touches,
  as the people who use, run, and build on the modules. A change is done when the product is better.
- **Shape what exists.** Edit, merge, move or delete until the result reads as if written today.
  Adding is the last option.
- **Smallest fix first, judged as a user.** For a defect, start from the smallest change that fixes
  its cause, and name a larger rework as an option with its cost. When readers or app authors see the
  problem, in the app, in messages or in exports, judge the fix as they would: switching something
  off is not the smallest fix.
- **A refactor keeps behaviour.** It changes no output, and you check that against the output before it.
- **One place per fact.** A rule, a fact or a piece of logic lives in one place. Others link or import it.
- **Small units.** A module's exported functions live one per file in `Public/`, helpers in `Private/`.
  The `.psm1` only loads them. A function does one job. C# goes into `.cs` files, never into here-strings.
  When a second place needs something, build the shared piece first.
- **Common practice first.** Write PowerShell, React and JavaScript the way their communities do.
  A deviation names its reason.
- **Say what does not fit.** Duplication, a growing function or a page nobody can read: name it in the
  pull request and propose the fix.
- **A setting keeps its job.** Before a parameter, a limit or an option takes a second job, read its
  docs and who sets it. An app that set it for the first job must not get the second without a word:
  give the second job a parameter of its own.
- **Waiting times belong to the app author.** A waiting time or limit that depends on someone's server,
  network or data is a parameter with a sensible default, not a fixed number. A version may leave the
  parameter for later when that is decided on purpose: an issue on a milestone names it.
  A limit that only protects against oversized or hostile input may stay fixed.

- **The module standard.** Every module follows [the module standard](docs/development/module-standard.md).
  `npm run standard` checks what a script can see. The check, its list of known gaps and what decides
  about them are in `build/standard/`.

## Layout

- `modules/<Module>/` - one component module: `Components/` (React/JavaScript), `<Module>.psm1`,
  `<Module>.psd1`, `package.json` + `package-lock.json`, `examples/`, `README.md`, `CHANGELOG.md`.
  `standard.json` says how far a component module follows the module standard, `library.json` what its library can do.
  A split module (ECharts, Pivot, EventCalendar, Survey, Media, Gantt, Tour, Barcode and CommandPalette) has `Public/` and `Private/` with one function per file. A module
  with rules of its own has an `AGENTS.md` in its folder; read it before changing that module. Perspective and the demo modules have one or three functions, still in the `.psm1`.
  A module without `package.json` is PowerShell only (the demo modules with their app in `Apps/`).
  A module's `Build.psd1` names files from elsewhere in the repository the build copies into it (the
  pivot demo carries the site's examples and data snapshots and the pivot showcase), so each is defined once.
- `shared/js/` - JavaScript used by several modules: the PSU theme bridge with the `--psu-chart-*` token names
  (`chartTokens.js`), a text size given as a bare number (`fontSize.js`), the latest props for handlers
  registered once (`useLatest.js`), the hand-over of a component's state across PSU's remount
  (`handOver.js`), running a script of the app and reading its answer (`endpointAnswer.js`), column matching and the answer
  to `Get-UDElement` in `elementState.js`, the named formats in `formatters.js`, which web addresses a component
  may load or open in `address.js`, offering a file for download (`download.js`), the CSV/XLSX export (`exporter.js`, which takes a module's
  format resolver; a module that uses it pins `fflate` in its own `package.json`). Compiled into each module's bundle; never a runtime dependency between modules.
  Text contrast on fills serves only the ECharts module and lives in its `Components/`.
- `shared/css/base-values.css` - the default look the modules share, light and dark. `node build/base-values.js` writes it into the
  stylesheets that have the block for it; run it after a change. `npm run standard` fails for a default that is none of these
  values, so a change to this file changes the standard and needs a maintainer ([The shared look](docs/development/shared-look.md)). A correction
  in one module that holds for all of them goes into the standard in the same change; one that holds only there is an exception with its reason.
- `shared/powershell/` - PowerShell used by several modules (data conversion with its C# converter in
  `RowConverter.cs`, asset registration, compiling a `.cs` file under a versioned type name), one
  function per file. `build/Copy-SharedCode.ps1` copies it with the `.cs` files into each built module's
  `Private/` and writes `Private/SHARED.txt`: the content hashes of `shared/` the module was built from.
- `build/` - `New-Module.ps1` with its template in `new-module/` (creates a module and its demo),
  `standard/` (the check of the [module standard](docs/development/module-standard.md)), `Build-Module.ps1`, the shared webpack configuration, the growth guards in `growth.js`,
  `Test-BuiltModule.ps1` (loads a built module in a new process and checks its commands), `Get-ReleaseTag.ps1` (names
  the tags of a release for `.github/workflows/tag.yml`), `audit.js` (known weaknesses in the packages of a pull
  request, a release or, once a day, every lock file) and the one
  `Endpoint` stub for tests and the site build (`Endpoint.cs`, added by `Add-EndpointType.ps1`).
  Webpack writes a module's bundle to `modules/<Module>/dist/`; `Build-Module.ps1` copies it into `output/`.
  `Get-ThirdPartyNotice.ps1` writes `THIRD-PARTY-NOTICES.txt` from the lock file and stops when a
  package that is not optional is not installed (run `npm ci` in the module first). A package
  without a licence file of its own gets its text in `build/licenses/<package>.txt`; update its
  `Version:` and `Source:` lines with each version bump of that package, or the build stops.
- `docs/` - the documentation site (Zensical, `zensical.toml`, shared design of eizedev/brand): the pages
  as Markdown, the complete documentation of every module. `docs/site/` builds its live parts:
  `examples.ps1`, `examples-eventcalendar.ps1`, `examples-survey.ps1`, `examples-media.ps1`, `examples-gantt.ps1`, `examples-tour.ps1`, `examples-barcode.ps1` and `examples-commandpalette.ps1` (code and chart from one source, run with the real
  `New-UDEChart`/`New-UDPivotReport`/`New-UDEventCalendar`/`New-UDPerspective`/`New-UDSurvey`/`New-UDGantt`/`New-UDTour`/`New-UDBarcode`/`New-UDCommandPalette` or the media module's commands by `Build-Site.ps1`, which writes the snippets the pages include with `--8<-- "examples/<id>.md"`),
  `src/charts.jsx` (draws the modules' own components into the pages) and its own `package.json`. A new
  parameter or chart type belongs on the page that owns its topic, with an example there. Zensical's
  `llmstxt` plugin writes `llms.txt`, `llms-full.txt` and a Markdown file per page from the pages in the
  sections of `[project.plugins.llmstxt.sections]` (every page in exactly one, `tests/js/llms-sections.test.js`).
- `examples/` - the apps behind the films of the README, one file each, which readers can copy.
  `docs/site/films/` records the films.
- `tests/js/` (node --test), `tests/browser/` (Playwright: the documentation site in three browsers, and
  the showcase apps on a PSU instance when their address is set; which spec needs which variable:
  [docs/development](docs/development/index.md#browser-tests-on-psu)), `tests/powershell/` (Pester).

## Commands

Before you push, run the local minimum in [CONTRIBUTING.md](CONTRIBUTING.md#check-your-change); CI
runs the rest. All commands, for reference:

```bash
npm ci && npm test                                   # JavaScript unit tests (repository root)
npm run growth                                       # the growth guards, below
npm run standard                                     # the module standard: docs/development/module-standard.md
npm run lint                                         # ESLint, as CI runs it
npx playwright install chromium firefox webkit && npm run test:browser   # after building the site
# browser tests against showcase apps on a PSU instance: docs/development/index.md#browser-tests-on-psu
pwsh ./build/Build-Module.ps1 -Module PowerShellUniversal.Component.ECharts   # output/<Module>/<Version>
pwsh ./docs/site/Build-Site.ps1                      # examples, reference, charts script for the site
uv run --with-requirements <eizedev/brand>/docs-site/requirements.txt zensical build   # site/ (copy site.css and image-zoom.js into docs/assets/ and partials/copyright.html into overrides/partials/ from there first)
pwsh ./build/Publish-Module.ps1 -Module <Module> -Version x.y.z   # release check and zip (CI publishes)
pwsh -c 'Invoke-Pester -Path tests/powershell'       # Pester 5 or 6
pwsh ./build/Invoke-ScriptAnalysis.ps1              # PSScriptAnalyzer as CI runs it
```

`npm run growth` runs `build/growth.js`. It keeps code, tests, and docs from growing by appending.
The limits and their reasons are in that file. Each guard is a CI step:

- `powershell`: code lines per `.ps1`/`.psm1` file and per function, read with the PowerShell parser.
- `javascript`: lines and complexity per function in `modules/*/Components` and `shared/js`, read with ESLint
  (sources and parser options in `build/javascript-sources.js`, shared with `npm run lint`).
- `duplication`: copied JavaScript in the same folders, over the threshold in `.jscpd.json`, found with jscpd.
- `docs`: lines per docs page and README by kind of page, and of all of them together.

The offenders over a limit are in `build/growth-baseline.json`. A new or grown one fails. A smaller one
fails until `node build/growth.js --update` lowers the baseline in the same pull request. A raised
baseline needs its reason in the pull request's Summary.

**Growth tolerance.** A growth alarm means: stop and check the whole change. Never squeeze lines or
cut words only to pass a number. A pull request may raise the docs total in
`build/growth-baseline.json` (with `node build/growth.js --update --accept-growth`) by up to 2 % over
its value on main itself, after measuring, and names the raise with its measurement in its
Summary. `DOCS_TOTAL_MARGIN` is a separate drift allowance the check applies on top of it.
Any other raised entry, or a larger raise, needs a maintainer's decision before the merge. The Summary
names it, and the work goes on until then.

A change to a component is checked on a PSU test instance in a browser (light and dark theme, a
narrow and a wide window, the events it fires) before it is called done; unit tests do not cover
rendering. A release with several changes is checked there once more as a whole. Far-reaching changes
of a [pivotkit](https://github.com/eizedev/pivotkit) release are checked in the pivot module, together:
[A pivotkit change on PSU](docs/development/pivotkit-changes.md).

## Rules that matter here

- PSU provides React 18.3.1, ReactDOM and `UniversalDashboard` at runtime: they are webpack externals.
  Never bundle them, never depend on a library that needs React 19 or its own MUI.
- PSU serves only the files a module registers, at `/api/internal/javascript/<file>?dashboardId=<n>`
  (500 without the query): lazy chunks are merged into the one bundle. A Web Worker is a file of its
  own next to the bundle, found from the bundle's script address (the pivot module's import worker,
  `Components/importWorker.js`); a page where it cannot start must still work without it.
- Props reach the browser camelCased by PSU's serializer (`Team` arrives as `team`): match column names
  case-insensitively (`shared/js/columns.js`), never by exact key.
- Data goes through `ConvertTo-PSUComponentData` (DataTable, DBNull, dates). An `[ordered]` dictionary
  arrives in the browser as key/value pairs; return PSCustomObjects.
- PowerShell sends no functions: formats are names resolved in
  `shared/js/formatters.js`. Never evaluate a string from props as code.
- Every package is pinned to an exact version with a lock file; chart libraries have been hijacked on npm
  (`echarts-for-react`, May 2026). Prefer a small own wrapper over a wrapper package.
- Light and dark mode follow `<html data-theme>`; every visible colour must work on both.
- The README shows a film of most modules, and pictures. What each has to show: [the module standard](docs/development/module-standard.md#9-complete-when-it-ships).
- Showcase screenshots are the whole window of the showcase app on PSU, light and dark. `pivot-weather-*`,
  `pivot-rows-*`, `perspective-*`, `survey-form-*`, `media-carousel-*`, `media-video-*`,
  `media-compare-*` and `gantt-*` (except `gantt-showcase-*`) show the component alone, cut out without the page around it. How each picture is made:
  [Development](docs/development/index.md#this-site).
- PowerShell: approved verbs, advanced functions with comment-based help, ASCII-only `.ps1`/`.psm1`.
  - In a split module, a helper that needs many of a public command's parameters gets its
    `$PSBoundParameters` as `-Bound`. `tests/powershell/ModuleFiles.Tests.ps1` checks that every literal
    key a helper reads is a parameter of a public command, and that `Public/` matches `FunctionsToExport`.
- Behaviour is documented on the site pages in `docs/`; the root README and the module READMEs stay
  short (what it is, install, a quick example, links to the pages). Where pivotkit's docs own a topic
  (how readers use the report, the view format), link them instead of copying.
- Docs are British English, in short sentences.
- Docs describe the current state and name no release of pivotkit or a module, only minimum versions;
  history belongs in `CHANGELOG.md`, commits and pull requests.
- An entry from a contributor's pull request ends with the pull request and the name, after any issue link:
  `([#787](<issue link>), [#801](<pull request link>), thanks @login)`.
- Conventional Commits; one change per pull request, except a release's; every module keeps its own `CHANGELOG.md` and
  SemVer `ModuleVersion`. A break of its public interface (`docs/versioning.md`) is marked `**Breaking:**`
  there, with "Who is affected" and "What to do".
- A change in `shared/` reaches every module that uses it only with that module's next release: give
  each of them a CHANGELOG entry, and a patch release for a fix. Code moves into `shared/` only once a
  second module needs it; until then it stays in its module. No common runtime module: each module
  stays installable on its own.
- The theme tokens (`--psu-chart-*`, read by the ECharts module's `Components/themes.js` and the pivot
  module's `psu.css`, and documented on `docs/echarts/themes.md`) are the contract between the modules
  and an app's stylesheet: a token is added to the page and the reader together, and renaming or
  removing one is a breaking change in every module. A module's own tokens (`--psu-pivot-*`,
  `--psu-calendar-*`, `--psu-survey-*`, `--psu-media-*`, `--psu-gantt-*`, `--psu-tour-*`, `--psu-barcode-*`, `--psu-commandpalette-*`) fall back to the matching `--psu-chart-*` token (decision 0012).
  - Every visual value a reader sees and an app's design may change comes from a token, also when it
    is set from code: colours, font sizes and weights, font families, radii, sizes, gaps, opacity and
    line styles. Literals live only in the tokens' defaults: `shared/css/base-values.css`, the `LIGHT`/`DARK` values in the ECharts
    module's `Components/themes.js`, the `--psu-default-*` blocks of the pivot module's `psu.css`
    (its AGENTS.md) and of the calendar's, the survey's, the media module's, the Gantt chart's, the tour's, the barcode's and the command palette's stylesheet. Shapes such as `50%` circles and `0`, and layout steps computed from the data,
    are not theme values.
  - A value an app sets per chart (a threshold, a height) also gets a parameter of its own; `-Options`
    is the escape hatch, not that parameter. The parameter wins, the token is the app-wide default
    (the order on `docs/echarts/themes.md`).
  - A new visual value gets a `--psu-chart-*` token, added as this contract says; an existing literal
    becomes one when its code is touched (the ECharts module's open ones: #380). This follows pivotkit's
    rule ([Theme tokens](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/AGENTS.md#theme-tokens)),
    which [eizedev/pivotkit#1375](https://github.com/eizedev/pivotkit/issues/1375) extends to sizes and gaps.
- CI runs the browser tests in Playwright's container image: a new `@playwright/test` version (also a
  Dependabot pull request) raises the image tag and its digest in `ci.yml` with it; `tests/js/ci.test.js` fails
  until the tag matches the locked version and a digest is pinned.
- A new `@event-calendar/core` version (also a Dependabot pull request) is checked against what the
  EventCalendar module takes from it: `tests/js/eventcalendar-upstream.test.js` (exports, options,
  callbacks, methods, theme keys, views) and `tests/browser/site-eventcalendar.spec.mjs` (the
  `udec-ec-*` classes the `theme` option adds, `--ec-header-height` and `--ec-sidebar-width`) must
  pass. Read the release notes for changed defaults of the options in `Components/options.js` and
  look at the demo's month, week and timeline pages before the merge.
- A new `@svar-ui/react-gantt` version (also a Dependabot pull request) needs `node build/gantt-icons.js`.
  `tests/js/gantt*.test.js`, `tests/browser/site-gantt*.spec.mjs` and the Gantt demo spec on PSU must pass: the module
  intercepts its actions and reads its `wx-*` classes.
- A new `survey-core` version (also a Dependabot pull request) needs `node build/survey-definition-keys.js`, which
  writes the keys and types a definition may use; `tests/js/survey-upstream.test.js` fails until then.
- A new `driver.js` version (also a Dependabot pull request) is checked against what the Tour module takes from it:
  `tests/js/tour-upstream.test.js` (exports, options, methods, classes) must pass, and the demo app's tours are walked
  through before the merge.
- A new `@bwip-js/browser` version (also a Dependabot pull request) needs `node build/barcode-gs1.js`
  and a look at the licences in `build/licenses/@bwip-js/`.
  `tests/js/barcode*.test.js` must pass: they read each type back and compare what PowerShell accepts with what the library draws.
- A new `kbar` version (also a Dependabot pull request) is checked against what the CommandPalette module takes from it:
  `tests/js/commandpalette-upstream.test.js` (exports, state, options, how it matches) must pass, and the demo's browser test on PSU too.
- A demo module requires a minimum version of its component module: raise it when the showcase uses a
  new feature (a Pester test checks that the version exists).
- A demo app should stay plain PSU around the component: PSU's own commands and their parameters, as in the
  other demo apps. Where PSU's default looks broken or is hard to use, such as no space between a heading, its
  text and the component, fix it there with a parameter or a small `-Style`. Build no design that only the
  demo app needs.

### A change to the looks

What helps one view can make another one useless. When a font, a spacing, a size or a colour changes:

- Compare every view of the module with `main`: the same data, the default size, a narrow and a wide
  window, light and dark. Use the fullest realistic data. A release does this once, for all its changes.
- The pull request shows the pictures and says for each view what got better and what got worse. For an
  outside contributor's change, a maintainer can take them, and a side effect nobody asked for stands in our reply.
- A maintainer decides on every difference before the merge. A general permission to merge is not that decision.

## Reviews and merging

- A review judges the product after the change, not the diff: whole files, pages and flows. It also
  asks whether the change makes sense, reshapes instead of appending, and leaves every check on.
- Whoever wrote a change does not review it. An independent review is done by a person or a
  separate AI session that did not write the change. A maintainer's AI-written change gets one
  before it is pushed; for outside contributors it is strongly recommended
  ([CONTRIBUTING.md](CONTRIBUTING.md#make-a-change)). Findings come back as change requests.
- The changes of a release are reviewed together on the finished branch
  ([Releases](docs/development/release.md#1-the-release-pull-request)). That review also judges it as
  reader, app author and developer, with the built module on a PSU instance.
- A finding is fixed when the change does not do what was agreed, breaks something that worked, or
  loses or exposes data. Such fixes are checked until they work; a part that cannot be made to work
  stays out of the merge. Other findings become issues. A vulnerability, also one that only slows or
  stops the server, is never a public one: [SECURITY.md](SECURITY.md) says how to report it.
- Looking for new problems ends after two rounds of review on one change.
- Maintainers are listed in `.github/CODEOWNERS`. Every pull request needs green CI on its exact
  head and an independent review before the merge. A maintainer merges, or an AI agent a maintainer
  has explicitly allowed to merge for that work. Releases and changes to rule files wait for a
  maintainer's own merge. Rule files are `AGENTS.md`, `PRODUCT.md`, `CONTRIBUTING.md`,
  `RELEASING.md`, the pages in `docs/development/`, the module standard's check (`build/standard/`
  and its workflow, but not a list that only gets shorter),
  the pull request template and the decision records.
- CI for Dependabot: its pull request runs CI only when a maintainer adds the label `run-ci` after
  reading the update. Check that the head commit is the one you read, and add `run-ci` after any
  other label: a later label starts a run without it. Each new commit on it, your own included,
  needs the label again: remove it and add it. Until then `done` fails: do not merge the update.
- An issue is a defect, a risk or a feature request. Maintainers put each one on a milestone.
- Maintainers' issues and pull requests (also those their agents open) each have one text: the
  description, kept current. It says the problem, how to reproduce it, the cause and the solution.
  An issue holds a proposal with its reason, never a decision: anyone can write one, so it is judged
  before anything is built. The pull request says what was decided and why.
  "Worth knowing" adds a wrong turn when it spares the next person time. No work logs, review rounds
  or lists of files read or changed. Maintainers comment only to talk with other people.
- Someone else's issue or pull request keeps its text: cause, decision and solution go into one
  reply, kept current. Contributors only fill in the template.
- A lasting design decision becomes a decision record.

## Do not

- Commit `node_modules/`, `dist/` or `output/`.
- Add a module without the `PowerShellUniversal` tag in its manifest, a README and an example app.
- Put secrets, host names or anything about a particular installation into code, examples or tests.
- Name a vulnerability in public before the fixed release is out: no issue, commit or pull request
  text describes it until then; then the changelog does ([SECURITY.md](SECURITY.md)).
