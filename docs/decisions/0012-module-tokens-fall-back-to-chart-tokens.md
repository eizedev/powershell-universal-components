---
title: A module's own tokens fall back to the shared chart tokens
description: A module may add CSS custom properties of its own (--psu-pivot-*, --psu-calendar-*); each falls back to the matching --psu-chart-* token, so one stylesheet still themes every module.
status: accepted
date: 2026-12-13
---

# 0012 A module's own tokens fall back to the shared chart tokens

Sources: [#438](https://github.com/eizedev/powershell-universal-components/issues/438),
[#443](https://github.com/eizedev/powershell-universal-components/pull/443) (decided by the owner,
2026-12-13). Extends [0007](0007-theme-tokens-are-a-contract.md), which stays in force.

## Context and Problem Statement

[0007](0007-theme-tokens-are-a-contract.md) made one set of `--psu-chart-*` tokens the contract
between the modules and an app's stylesheet. Some modules draw things the chart tokens do not name:
the pivot module reads `--psu-pivot-*` in `psu.css` for the report's own parts, and the event
calendar (#438) needs values for its grid, panel and event types. An app that wants the calendar to
differ from its charts, such as a calmer accent, has no way to say so with the shared tokens alone.

## Considered Options

- Only `--psu-chart-*`: the calendar reads the chart tokens and nothing else.
- Properties per module with no link to the chart tokens.
- Properties per module that fall back to the matching `--psu-chart-*` token.

## Decision Outcome

Chosen option: properties per module that fall back to the shared tokens (#443), as the pivot module
already does. The event calendar reads `--psu-calendar-*`, then `--psu-chart-*`, then its own
`--psu-default-calendar-*` defaults in `eventcalendar.css`; `docs/eventcalendar/themes.md` lists
them.

- The rules of 0007 apply to a module's own tokens too: a token is added to its page and its reader
  together, and renaming or removing one is a breaking change of that module.
- A value the chart tokens already name falls back to that chart token, so one stylesheet with the
  `--psu-chart-*` tokens themes every module.

### Consequences

- Good: an app themes all modules with the shared tokens and changes one module where it needs to.
- Bad: more public names; each module's themes page has to say which chart token each of its own
  tokens falls back to.
