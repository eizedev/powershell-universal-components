---
description: "When and how maintainers check a pivotkit change in the pivot module on a PSU instance before it is merged or released: the criteria for a far-reaching change and the preview build."
---

# A pivotkit change on PSU

The pivot module draws pivotkit's report inside PSU, where React 18, PSU's theme switch and its page
events can break what pivotkit's own tests pass. Maintainers therefore check the pivot module on a PSU
instance with a preview build:

- once per release of the pivot module
- before a far-reaching change to pivotkit-react or pivotkit-element is merged in pivotkit

A change in pivotkit-react or pivotkit-element is far-reaching when it:

1. adds a feature or a new way to operate the report
2. touches events on the page or document, the keyboard, focus or the clipboard
3. changes how the report loads or mounts: React 18's legacy root, lazy loading, load groups, drag and drop
4. removes or renames an option, prop, attribute or export the pivot module passes on
5. changes shared styles, tokens or the layout of many views

One colour, one text, the CSS of one place, tests, docs and server changes the pivot module does not
call are not far-reaching. A maintainer's pull request in pivotkit says in one line whether it needs
the check, and why.

The check, on a branch you do not push:

1. Pack the change's pivotkit packages (`npm pack` in pivotkit) and install them into the pivot
   module's folder.
2. Set `ModuleVersion` to a preview version such as `x.y.9000` and build the module.
3. Install it on the PSU instance next to the released version.
4. Run the pivot specs of [Browser tests on PSU](index.md#browser-tests-on-psu) and `site.spec.mjs`,
   and try the task the change is for.
5. Remove the preview version. It is never published.
