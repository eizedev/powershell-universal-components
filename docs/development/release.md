---
description: "The maintainers' checklist for a module release: the release pull request, a walk through the docs, the tag, the approval for the PowerShell Gallery, the GitHub release and the checks before a release is complete; and the one-time setup."
---

# Releases

Only maintainers release. This page is their checklist. Each module has its own SemVer
`ModuleVersion` and `CHANGELOG.md` and is released on its own, from a tag `<Module>-v<Version>` on
`main`. A module that requires another one (a showcase app requires its component module) is
released after it: the gallery checks that the required version is there. Each pivotkit release is
followed by a pivot module release that pins the new pivotkit versions.

## Each release

### 1. The release pull request

The maintainers' changes for a release come in one pull request, together with the version and the
changelog. It can hold a component module and its showcase app. A contributor's pull request is merged
by itself and does not wait for a release. An urgent fix takes the same way with one change.

- Fix the list of changes before the work starts. What comes up later goes into the next release.
- Collect the changes on a local branch `release/<Module>-x.y.z`, one commit per change. Check each
  change to a component on PSU by itself.
- Have the finished branch reviewed as a whole, and the fixes once more, before you upload it.
- Upload it once, as a draft. An earlier upload is only for what nothing but CI can test.

It also prepares the version:

- In the module's `CHANGELOG.md`, move the entries from `[Unreleased]` to `## [x.y.z] - YYYY-MM-DD`.
  Pick the version by [Versioning](../versioning.md). A prerelease (`x.y.z-rc1`) also sets
  `Prerelease` in the manifest's `PSData`.
- Set `ModuleVersion` in the module's manifest to `x.y.z`. The release stops when the tag, the
  manifest or the CHANGELOG section disagree.
- The gallery shows the CHANGELOG section as the release notes and accepts at most 10,600 characters.
  A longer section is cut before the last entry that fits and ends with the link in the manifest's
  `PSData.ReleaseNotes`, which must then be an `https` link; the GitHub release keeps the whole section.
- For a showcase app that uses something new of its component module, raise the minimum version in
  its `RequiredModules`, and release the component module first.
- Check that every dependency is still maintained, as
  [CONTRIBUTING.md](https://github.com/eizedev/powershell-universal-components/blob/HEAD/CONTRIBUTING.md#dependencies)
  says for a new one. Name what you find in the pull request.
- Update [Upgrading](../upgrading.md). `tests/js/upgrading.test.js` checks it against the changelogs:
    - A new minor version with breaks: move the module's entries from "In the next release" into a
      section of their own for that version, in place of the module's section for the minor before.
    - A new minor version without breaks: remove the module's section for the minor before.
    - A patch release: nothing moves.

### 2. Walk through the docs with the built module

Do this before the merge. Build the module from the pull request's branch (`./build/Build-Module.ps1`)
and install it on a PSU instance. Follow
[Getting started](../getting-started.md) and the module's overview page as written. Have someone who
did not write them review the docs and the built module against the release. For the pivot module,
test the whole chain: an identity provider, pivotkit-server and pivotkit-mcp behind the PSU instance,
with the browser tests on PSU ([Development](index.md#browser-tests-on-psu)). Fix what does not run
before the merge: a published version cannot be changed. Then set, in "Tested with" of the
module's PowerShell Universal row in [Compatibility](../compatibility.md), the version of the line the walk ran on, such as
2026.2, to that PSU version, in the same pull request.

**Look at the module as a newcomer.** Open the README, the docs start page and every page of the module, light and dark:

- The first picture shows at first sight what the module is good for: something PSU does not do out of the box.
- Each view that opens after a click and belongs to what the module adds has a picture, such as a gallery in
  full size, a playing video or a panel with details. Rather one picture too many than one missing.
- What works only in motion, such as a number that rolls, is never the first picture.
- The pictures of the README, the start page and the module's overview show no code and nothing of the
  documentation site. A picture of an app shows its whole window.

How to take them: [This site](index.md#this-site). A maintainer approves the pictures before the merge.

Then merge the pull request with "Rebase and merge", so `main` keeps one commit per change. That merge
decides on the release.

### 3. Tag

Wait until CI has passed on `main` for the newest commit the pull request brought there, the release commit. The release needs that green CI run and
fails otherwise; re-run it once CI is green. Then tag the release commit:

```bash
git tag <Module>-vx.y.z && git push origin <Module>-vx.y.z
```

A tag on a commit that is not on `main` stops the workflow before anything is built.

### 4. Approve the publication

`release.yml` tests, builds and checks the module, then waits for approval in the environment
`psgallery`. Approve it there. It then publishes the module to the PowerShell Gallery.

After the gallery, the workflow creates the GitHub release with the zip, the CHANGELOG section and a
link to the version's page in the gallery. For a component module (not a showcase app, not a
prerelease) it also starts a discussion in Announcements. When a step fails, re-run the failed jobs:
each step skips what already exists.

### 5. Before the release is complete

- Check that the version is in the gallery and that the GitHub release and its announcement are there.
- Add a section `## Contributors` at the end of the GitHub release
  (`gh release edit <tag> --notes-file notes.md`) and its announcement. It thanks everyone whose pull
  request is in the release and who is neither a maintainer (`.github/CODEOWNERS`) nor a bot, also
  for tests, CI and docs that the CHANGELOG leaves out. One line per person:
  `@login: #n, #m. Thank you!`, or `@login made their first contribution: #n, #m. Thank you!` when
  they had no merged pull request here before (`gh pr list --author <login> --state merged`). Find
  them with `gh pr list --state merged --search "merged:>=<date of the previous tag>" --json number,author,files`;
  pull requests that touch no module go into the next module release.
- **Look at the entry pages in light and dark**: the README, the docs start page and the module
  overview, of this repository and of [pivotkit](https://github.com/eizedev/pivotkit), whose docs the
  pivot pages hand readers over to. Each image must show, in the theme it was made for. A problem
  here is fixed in the docs, or with a patch release.

## Trial run

"Run workflow" on `release.yml` with a tag name checks a release without publishing anything. That
trial run checks main membership and the CI run of the ref you choose to run it on, not of the tag
you type.

## One-time setup

Once per repository: Settings > Environments > `psgallery` with the maintainers as required reviewers
and deployment tags `*-v*`; in that environment (never as a repository secret) the secret
`PSGALLERY_API_KEY`, a gallery key scoped to the repository's module names. A ruleset lets only
maintainers create `*-v*` tags.
