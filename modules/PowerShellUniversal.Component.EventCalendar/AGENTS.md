# AGENTS.md - EventCalendar module

Rules for `PowerShellUniversal.Component.EventCalendar` on top of the repository's [AGENTS.md](../../AGENTS.md).

- **The views belong together.** A font, a spacing or a height that helps one view can make another one
  useless. When a change alters how events or the grid look, compare every value of `-Views` with `main`:
  the same events, the default `-Height`, a narrow and a wide window. Use a day with at least five
  events, events at the same time, all-day events and long titles.
- **A maintainer decides on every difference before the merge.** The pull request shows the pictures and
  says for each view what got better and what got worse. Ask about a side effect nobody asked for in a
  comment of its own, and merge only after a maintainer's answer to it. A general permission to merge
  is not that answer. A maintainer can take the pictures for an outside contributor.
