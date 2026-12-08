# AGENTS.md - Pivot module

Rules for `PowerShellUniversal.Component.Pivot` on top of the repository's [AGENTS.md](../../AGENTS.md).

- `Private/Settings/` holds the module's `$Script:` limits and state, loaded after the functions; C#
  lives in `Private/*.cs`.
- `psu.css` writes its dark values for pivotkit's `[data-pk-theme="dark"]`, never for the page's
  `data-theme`: an export reads each theme from the report itself. Every visual value there is a token;
  literals only in the `--psu-default-*` blocks. `tests/js/pivot.test.js` checks both.
- A `catch` around an HTTP request or the reading of its answer calls
  `Remove-UDPivotErrorRecord -ErrorRecord $_` first, so no request, header or token stays in `$Error`.
- The import worker (`Components/importWorker.js`) is a file of its own next to the bundle; the page
  must still work when it cannot start.
- How a pivotkit change is tested with this module before a pivotkit release:
  [docs/development/pivotkit-changes.md](../../docs/development/pivotkit-changes.md).
