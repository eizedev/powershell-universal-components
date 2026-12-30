---
description: "When and how maintainers check a change in pivotkit-react in the pivot module on a PSU instance before a pivotkit release: the criteria for a far-reaching change and the preview build."
---

# A pivotkit change on PSU

The pivot module draws its report with [pivotkit](https://github.com/eizedev/pivotkit)'s
`pivotkit-react` inside PSU, where React 18, PSU's theme switch and its page events can break what
pivotkit's own tests pass. A release of the pivot module is checked on PSU in its
[release walk](release.md#2-walk-through-the-docs-with-the-built-module). This page covers the check
before pivotkit releases far-reaching changes in pivotkit-react: once per release, with all its changes
together, in a preview build of the pivot module.

A change in pivotkit-react is far-reaching when it:

1. adds a feature or a new way to operate the report
2. touches events on the page or document, the keyboard, focus or the clipboard
3. changes how the report loads or mounts: under React 18's `ReactDOM.render`, as PSU mounts it,
   lazily loaded parts, or drag and drop
4. removes or renames an option, prop or export the pivot module passes on
5. changes shared styles, tokens or the layout of many views

One colour, one text, the CSS of one place, tests, docs and server changes the pivot module does not
call are not far-reaching. pivotkit's release pull request says in one line whether it needed
the check, and why.

The check, on a local branch you never push:

1. In pivotkit, on the finished branch of the release, before it is uploaded, build and `npm pack` the packages the pivot module pins
   (`pivotkit-core`, `pivotkit-react`, `pivotkit-report`, `pivotkit-xlsx`), so there is one copy of each.
2. In the pivot module's folder, `npm install` those tarballs. This rewrites `package.json` and
   `package-lock.json`; never commit them.
3. Set `ModuleVersion` to a preview version such as `x.y.9000` and build with
   `./build/Build-Module.ps1 -Module PowerShellUniversal.Component.Pivot -SkipNpmInstall`. Without
   `-SkipNpmInstall` the build runs `npm ci` and puts the released pivotkit back.
4. Install it on a PSU test instance and point a showcase app at it.
5. Run the pivot specs of [Browser tests on PSU](index.md#browser-tests-on-psu), and try the task each
   change is for.
6. Remove the preview version from the instance, delete the branch and run `npm ci` in the module's
   folder. The preview is never published.
