---
title: Compatibility
description: Which versions of PowerShell Universal and PowerShell and which browsers the modules work with, and how each was tested.
---

# Compatibility

What the modules work with, and how that was tested. A version not named here may work: no module
refuses to load on another version of PowerShell Universal (PSU). But nobody has checked it.

## PowerShell Universal { #psu }

| Module | Supported lines | Tested with |
| --- | --- | --- |
| Barcode | 2026.2 and 2027.1 | 2026.2.5 and 2027.1.2 |
| CommandPalette | 2026.3 and 2027.1 | 2026.3.6 and 2027.1.2 |
| ECharts | 2026.3 and 2027.1 | 2026.3.6 and 2027.1.2 |
| EventCalendar | 2026.2, 2026.3 and 2027.1 | 2026.2.5, 2026.3.6 and 2027.1.2 |
| Gantt | 2026.2 and 2027.1 | 2026.2.5 and 2027.1.2 |
| Media | 2026.2, 2026.3 and 2027.1 | 2026.2.5, 2026.3.6 and 2027.1.2 |
| Perspective | 2026.2 and 2026.3 | 2026.2.5 and 2026.3.6 |
| Pivot | 2026.3 and 2027.1 | 2026.3.6 and 2027.1.2 |
| Survey | 2026.2, 2026.3 and 2027.1 | 2026.2.5, 2026.3.6 and 2027.1.2 |
| Tour | 2026.2 and 2027.1 | 2026.2.5 and 2027.1.2 |

A line is the first two numbers of a version, such as 2026.3. The table holds for the newest release of each module, tested
by hand on PSU test instances in a browser ([Development](development/index.md#browser-tests-on-psu)).

From its next minor release on, a module supports the two lines that are newest at that time:

- The newest line gets the full check. On the one before it, a short check: the showcase app loads and draws, and a click
  reaches its script block.
- The module keeps these lines until its next minor release, also when a newer PSU comes out. A patch release can
  add the newest line, but drops none.
- A defect that shows only on a line no longer supported is not fixed.

A demo module supports what its component module supports.

Run the newest line that all your modules support, in its newest version. The
[release notes](https://devolutions.net/powershell-universal/release-notes/) of PSU list the security fixes of each
version; the [security advisories](https://devolutions.net/security/advisories/) may name only the newest line.
The fixes of [DEVO-2026-0052](https://devolutions.net/security/advisories/DEVO-2026-0052/) are in 2026.3.6 and 2027.1.1.
For 2026.2 there is no version with them: leave that line as soon as your modules support a newer one.

## Everything else

| Works with | Supported | Tested with | How |
| --- | --- | --- | --- |
| PowerShell | 7.6 or later for Pivot and 7.4 or later for the other modules, in the PSU environment the app runs in | the PowerShell 7 of GitHub's runner, not pinned; 7.4 itself is not tested | Pester tests on every pull request, and each built component module loaded in a new process |
| Browsers | desktop browsers built on Chromium, Firefox and WebKit | Chromium, Firefox and WebKit, the engine of Safari | Playwright: the components on this site on every pull request, the showcase apps on PSU by hand |
| pivotkit's command line, for `Invoke-UDPivotReport -Engine Node` | what [Two engines](pivot/reports.md#two-engines) names | pivotkit-cli 0.5.0, 0.6.0, 0.7.0, 0.8.1, 0.9.0, 0.11.0, 0.11.1, 0.11.2, 0.12.0, 0.14.0 and 0.16.0 | the pivot module's opt-in tests against the real command line ([Development](development/index.md#report-command-against-the-real-pivotkit)) |
| pivotkit-server, for the tokens of `New-UDPivotUserToken` | what [the Sign-in page](pivot/server-sign-in.md#a-token-for-the-signed-in-user) names | pivotkit-server 0.17.0 | Pester against the real server on every pull request ([Development](development/index.md#report-command-against-the-real-pivotkit)) |
| pivotkit-server, for `Invoke-UDPivotReport -Engine Rest` | what [Reports from a pivotkit-server](pivot/reports-server.md) names | pivotkit-server 0.10.0, 0.11.0, 0.11.1, 0.13.0, 0.15.0 and 0.17.0 | Pester against the real server: 0.17.0 on every pull request with the token tests, the others by hand with every opt-in test ([Development](development/index.md#report-command-against-the-real-pivotkit)) |

The enlarged event calendar sits between PSU's app bar and its modals by stacking level, as PSU
2026.2, 2026.3 and 2027.1 draw them (`--psu-calendar-enlarged-layer`, [Themes and layout](eventcalendar/themes.md));
Escape leaves a modal over it alone, found by `aria-modal`.

Not tested: the Safari app, iOS and Android browsers. Only the video player of the media module was also tried by hand on an iPhone. Windows PowerShell 5.1 does not load the
modules.

## When the lowest versions rise { #lowest-versions }

- **PowerShell:** the modules need the oldest LTS version that Microsoft supports
  ([support dates](https://learn.microsoft.com/powershell/scripting/install/powershell-support-lifecycle)).
  When its support ends, the next minor release of each module needs the next LTS version. The manifest
  names it without a patch version, because PSU brings its own PowerShell.
- **PowerShell Universal:** with a module's next minor release, as [above](#psu).

Raising the lowest version of either is a breaking change ([Versioning](versioning.md#what-is-public-interface)). What a pivot feature
needs from a pivotkit-server is on its page, such as [Rows from a server](pivot/server-rows.md).
