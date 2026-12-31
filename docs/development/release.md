---
description: "The maintainers' checklist for a module release: the release pull request, a walk through the docs, the tags, the approval for the PowerShell Gallery, the GitHub release and the checks before a release is complete; and the one-time setup."
---

# Releases

Only maintainers release. This page is their checklist. Each module has its own SemVer
`ModuleVersion` and `CHANGELOG.md` and is released on its own, from a tag `<Module>-v<Version>` on
`main`. A module that requires another one (a showcase app requires its component module) is
released after it: the gallery checks that the required version is there. Each pivotkit release is
followed by a pivot module release that pins the new pivotkit versions.

## Each release

### 1. The release pull request

A maintainer collects the changes of a release on a local branch `release/<Module>-x.y.z`, one commit
per change, and has the finished branch reviewed as a whole. It can bring one module, a component module
with its showcase app, or several others together, and has the name of one of them. After the walk of
step 2 it goes up as one draft pull request; a later fix is a commit of its own. When the branch
conflicts with `main`, the maintainer builds it anew on `main` and opens a new pull request from
`release/<Module>-x.y.z-again`. A contributor's pull request is merged by itself and does not wait for a release.

The branch also prepares the version:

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

Do this before the upload. Build the module from the finished branch (`./build/Build-Module.ps1`) and
install it on a PSU instance. Follow
[Getting started](../getting-started.md) and the module's overview page as written. The review of
the branch covers these pages and the built module too. For the pivot module,
test the whole chain: an identity provider, pivotkit-server and pivotkit-mcp behind the PSU instance,
with the browser tests on PSU ([Development](index.md#browser-tests-on-psu)). Fix what does not run
before the merge: a published version cannot be changed.

For a minor or first release, the walk runs on the newest line of PSU, and the line before it gets the short check. For a
patch release, it runs on the newest line in the module's row. Then set the lines and the tested versions of that row in [Compatibility](../compatibility.md#psu), on the same branch:

- **Minor or first release:** the two newest lines. A line that goes is a breaking change, with its entries in the changelog
  and in [Upgrading](../upgrading.md) (step 1).
- **Patch release:** the lines stay. To add the newest line, do the walk on it too.

**Look at the module as a newcomer.** Open the README, the docs start page and every page of the module, light and dark.
Hold the pictures against [the module standard](module-standard.md#9-complete-when-it-ships).
How to take them: [This site](index.md#this-site). A maintainer approves the pictures before the merge.

A maintainer merges the pull request with "Rebase and merge", which keeps the commits. That merge
decides on the release.

### 3. Tag

Once CI has passed on `main` for the release commit, the newest one the pull request brought there, the
workflow `tag.yml` sets a tag `<Module>-vx.y.z` on it for each module it releases. It knows a release by
the name of its branch. A module counts as released when the pull request added a dated section for its
version to its CHANGELOG.

When that workflow is switched off, or stops and the release is right, push the tags by hand after CI has
passed, one at a time, since GitHub starts no release run when more than three arrive at once:

```bash
git tag <Module>-vx.y.z <release commit> && git push origin <Module>-vx.y.z
```

**A fix after the merge**, because CI cannot pass or something is found before the approval, goes up from
`release/<Module>-x.y.z-again`, with the module and version of the first branch. The tags then belong on
the newest commit of that pull request. The workflow stops when this one leaves another module without its tag:

1. A version that is in the gallery already keeps its tag, and its fix is a new patch version in a
   release of its own. The steps below are for the other modules of the release.
2. When their tags are set, reject the approval of the release runs they started, switch `tag.yml` off
   and delete these tags. A repeated CI run would set them again.
3. Once CI has passed on the new commit, push these tags on it by hand, since the workflow does not find
   the whole release in this pull request. Then switch `tag.yml` on again.

A tag on a commit that is not on `main` stops the release before anything is built.

### 4. Approve the publication

`release.yml` tests, builds and checks the module, then waits for approval in the environment
`psgallery`. Approve it there. It then publishes the module to the PowerShell Gallery. Approve a showcase
app only after its component module is published.

It stops before the approval when npm knows a weakness of level high or critical in the module's
packages. Update the package as [a fix after the merge](#3-tag).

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
`PSGALLERY_API_KEY`, a gallery key scoped to the repository's module names.

`tag.yml`, which sets the tags, needs the token of a GitHub App: in the environment `release-tag` (never in
the repository) the variable `TAG_APP_CLIENT_ID` and the secret `TAG_APP_PRIVATE_KEY`. The repository
variable `TAG_RELEASE_ENABLED` with the value `true` switches the workflow on, once the rest is in place.
