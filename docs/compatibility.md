---
title: Compatibility
description: Which versions of PowerShell Universal and PowerShell and which browsers the modules work with, and how each was tested.
---

# Compatibility

What the modules work with, and how that was tested. A version not named here may work, but nobody
has checked it.

| Works with | Supported | Tested with | How |
| --- | --- | --- | --- |
| PowerShell Universal | 2026.2 and 2026.3 | 2026.2.5 and 2026.3.5 | by hand on PSU test instances, in a browser, before a change to a component is done ([Development](development/index.md#browser-tests-on-psu)) |
| PowerShell Universal, for the tour module | 2026.2 and 2027.1; 2026.3 may work, but nobody has checked it | 2026.2.5 and 2027.1.2 | the same way |
| PowerShell | 7.6 or later for Pivot and 7.4 or later for the other modules, in the PSU environment the app runs in | the PowerShell 7 of GitHub's runner, not pinned; 7.4 itself is not tested | Pester tests on every pull request, and each built component module loaded in a new process |
| Browsers | desktop browsers built on Chromium, Firefox and WebKit | Chromium, Firefox and WebKit, the engine of Safari | Playwright: the components on this site on every pull request, the showcase apps on PSU by hand |
| pivotkit's command line, for `Invoke-UDPivotReport -Engine Node` | what [Two engines](pivot/reports.md#two-engines) names | pivotkit-cli 0.5.0, 0.6.0, 0.7.0, 0.8.1, 0.9.0, 0.11.0, 0.11.1, 0.11.2 and 0.12.0 | the pivot module's opt-in tests against the real command line ([Development](development/index.md#report-command-against-the-real-pivotkit)) |
| pivotkit-server, for the tokens of `New-UDPivotUserToken` | what [the Sign-in page](pivot/server-sign-in.md#a-token-for-the-signed-in-user) names | pivotkit-server 0.10.0 | Pester against the real server on every pull request ([Development](development/index.md#report-command-against-the-real-pivotkit)) |
| pivotkit-server, for `Invoke-UDPivotReport -Engine Rest` | what [Reports from a pivotkit-server](pivot/reports-server.md) names | pivotkit-server 0.10.0, 0.11.0, 0.11.1 and 0.13.0 | Pester against the real server: 0.10.0 on every pull request with the token tests, the others by hand with every opt-in test ([Development](development/index.md#report-command-against-the-real-pivotkit)) |

The media module was tested the same way with 2026.2.5 and 2027.1.2, so it also works with PowerShell Universal 2027.1.

The enlarged event calendar sits between PSU's app bar and its modals by stacking level, as PSU
2026.2 and 2026.3 draw them (`--psu-calendar-enlarged-layer`, [Themes and layout](eventcalendar/themes.md));
Escape leaves a modal over it alone, found by `aria-modal`.

Not tested: the Safari app, iOS and Android browsers. Only the video player of the media module was also tried by hand on an iPhone. Windows PowerShell 5.1 does not load the
modules.

## When the lowest versions rise { #lowest-versions }

- **PowerShell:** the modules need the oldest LTS version that Microsoft supports
  ([support dates](https://learn.microsoft.com/powershell/scripting/install/powershell-support-lifecycle)).
  When its support ends, the next minor release of each module needs the next LTS version. The manifest
  names it without a patch version, because PSU brings its own PowerShell.
- **PowerShell Universal:** the modules follow the versions that Devolutions supports. The table above
  says which ones: only those are tested.

Raising one is a breaking change ([Versioning](versioning.md#what-is-public-interface)). What a pivot feature
needs from a pivotkit-server is on its page, such as [Rows from a server](pivot/server-rows.md).
