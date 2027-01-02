# Contributing

Thanks for helping.

- Bug reports and concrete feature requests go into [issues](https://github.com/eizedev/powershell-universal-components/issues).
- Questions and ideas go into [discussions](https://github.com/eizedev/powershell-universal-components/discussions).
- Security reports go privately, see [SECURITY.md](SECURITY.md).
- Everyone follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- Read [PRODUCT.md](PRODUCT.md): what the modules are, for whom, and what they are not.
- A new feature starts as an issue that says what problem it solves and for whom.
- [AGENTS.md](AGENTS.md) holds the layout, the commands and the rules that keep modules working inside PSU.
- Node.js and PowerShell 7.4+ in the versions [Development](docs/development/index.md#build-and-test) names.

## Make a change

1. Fork the repository and create a branch named after the change: `feat/...`, `fix/...` or `docs/...`.
2. Read each file and page you touch whole, and reshape it instead of appending. For a fix, write
   the test first (see [Tests](#tests)).
3. Run the checks below.
4. Update the pages in `docs/` and add an entry under `[Unreleased]` in the `CHANGELOG.md` of each
   module you changed: one sentence of at most 160 characters, link URLs not counted; the details go into
   the issue (`tests/js/changelog.test.js` checks it, without a break's sub-items). Once the pull request is open, end the entry with it
   and your name, after any issue link: `([#123](https://github.com/eizedev/powershell-universal-components/pull/123), thanks @you)`.
   If you leave it out, the maintainer adds it. Each release also thanks its contributors by name.
5. Open a pull request. Use Conventional Commits with the module as scope: `fix(pivot): ...`.
   An independent review before you open it is strongly recommended: have code an AI assistant wrote
   reviewed by someone who did not write it, and read, run and understand it yourself. Every pull
   request gets an independent review before the merge anyway ([AGENTS.md](AGENTS.md#reviews-and-merging)).

## Check your change

Every change, from the repository root:

```bash
npm ci
npm run lint
npm test
npm run growth
npm run standard
pwsh ./build/Invoke-ScriptAnalysis.ps1
pwsh -c 'Invoke-Pester -Path tests/powershell'
```

When `npm run growth` reports that something shrank, lower the baseline in the same pull request with
`node build/growth.js --update`. When it reports growth, [AGENTS.md](AGENTS.md#commands) says what
you may raise yourself and what a maintainer decides. `npm run standard` holds the modules against the
[module standard](docs/development/module-standard.md#check-a-module), which says what to do with a gap.

Then, depending on what you changed:

| You changed | Also run |
| --- | --- |
| a component (`Components/`) | `./build/Build-Module.ps1 -Module <Module>`, then check it on a PSU instance: light and dark theme, a narrow and a wide window, the events it fires |
| `shared/` | build every module that uses it; each gets a `CHANGELOG.md` entry |
| the ECharts or pivot module's packages | `npm ci` in its folder first: some unit tests skip without them. CI runs those tests with `node build/test-without-skips.js`, which fails on a skip |
| a page or an example in `docs/` | `pwsh ./docs/site/Build-Site.ps1`, build the site and `npm run test:browser` ([Development](docs/development/index.md#this-site)); a new page goes into `nav` and one `llmstxt` section of `zensical.toml` |
| a showcase app or a demo module | the browser tests on PSU ([Development](docs/development/index.md#browser-tests-on-psu)) |
| a `package.json` or lock file | `npm audit --audit-level=high` in that folder |

## Tests

- A fix comes with a test that fails without it: watch it fail, then fix the code.
- Never weaken, skip or delete a test to get green. If a test fails, say in the pull request whether
  the code or the test was wrong.
- A test checks what people see or get: the visible result, with data shaped like real data, driven
  as a person drives it (mouse and keyboard in a browser test). It checks values and types, not the
  wording of a message.
- Logic goes into plain `.js` modules tested with `node --test` in `tests/js/`, PowerShell into Pester
  tests in `tests/powershell/`. Rendering needs a browser: a Playwright test in `tests/browser/`.

## Dependencies

- A package new to this repository starts with its newest stable version, also when that is a new major
  version. Look it up when you add it.
- Before you build on it, search the library's issues, release notes and documentation for known problems
  in that version: a security hole, or a defect that breaks something the module needs. Only such a
  problem, another rule of this section or a limit of PSU such as React 18 is a reason for an older version.
  The pull request names it.
- Dependabot proposes an update once it is seven days old. An update you make yourself can be newer.
- Check the licence of every library you add: permissive (MIT, Apache-2.0, BSD) and free for companies.
- Check that it is maintained: its last release, whether its repository is archived, whether npm
  marks it deprecated, and whether a successor is announced. Maintainers check the same for every
  dependency before each release ([Releases](docs/development/release.md#1-the-release-pull-request)).
- Pin every package to an exact version and commit the lock file.
- Prefer a small own wrapper over a wrapper package.
- Never bundle React, ReactDOM or `UniversalDashboard`: PSU provides them ([AGENTS.md](AGENTS.md#rules-that-matter-here)).

## Triage

Maintainers give each new issue the label of the module its form names, and a milestone.

## Adding a module

Name it `PowerShellUniversal.Component.<Name>`, with `New-UD<Name>` and the type `ud-<name>`. Reuse
`shared/` instead of copying code. What it offers app authors and readers:
[Module standard](docs/development/module-standard.md). `./build/New-Module.ps1` creates it with its demo module, and
enters both in the build matrix and the forms. A new module needs:

- a README, a CHANGELOG, an example app and tests
- an entry in the build matrix of `.github/workflows/ci.yml` (`tests/js/ci.test.js` checks it)
- a label with the module's name, and the module as a choice in the issue forms and discussion
  templates (`tests/js/issue-forms.test.js` checks the choice)
- its pages in `nav` and in one `llmstxt` section of `zensical.toml`
- a link on the docs start page, and a section in the root README with its demo app and a link in the table of contents
- a film in the root README, with its app in `examples/` and its scene in `docs/site/films/scenes.mjs`
  ([how to record it](docs/development/index.md#this-site)). If you cannot record it, say so in the pull request

## Releasing a module

Maintainers release each module on its own. The checklist and the one-time setup are in
[Releases](docs/development/release.md).
