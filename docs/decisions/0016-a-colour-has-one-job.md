---
title: A colour has one job
description: The modules choose a colour by its job (telling things apart, an amount, two directions, a status) instead of taking everything from one palette. Charts show full colours, events and tasks a tint.
status: accepted
date: 2026-12-30
---

# 0016 A colour has one job

Source: [#779](https://github.com/eizedev/powershell-universal-components/pull/779)

## Context and Problem Statement

The calendar, the Gantt module, the charts and the pivot module each had a colour row of their own. One type had
several colours in one app, some types looked the same with a colour vision deficiency, and every new use needed
new colours. Which colours do the modules share, and what is each of them for?

## Considered Options

- One palette for everything.
- A small set of colours for each of four jobs.

For the row that tells things apart: a clear row, a muted one, and the published row
["Petroff 8"](https://arxiv.org/abs/2107.02270).

## Decision Outcome

Chosen option: a small set for each job, because a colour that means "failed" must not also be series 4, and a
gradient says "more" where a pie slice only says "other".

| Job | Colours | Example |
| --- | --- | --- |
| Telling things apart | the shared row, eight colours and four in reserve | event types, data series |
| An amount | light to dark steps of one colour | tickets per hour |
| Two directions | blue to red or blue to orange, over a neutral middle | temperature, deviation from a plan |
| A status | good, warning, bad | a failed backup |

- The clear row was chosen. The muted one looks calmer, but its violets are hard to tell apart. Petroff 8 was made
  for a white page only.
- The green of a status leans to blue, so that readers without green cones can tell it from the red.
- Charts keep the full colour, because there the fill is the data and a failed job has to stand out. Events and
  tasks have a tint and a border in the full colour, because their text has to stay readable.

[The module standard](../development/module-standard.md#5-it-fits-the-app) has the rules, `shared/css/base-values.css`
the values. The calendar and the Gantt module follow them since this record. The charts and the pivot module follow in
changes of their own. Media and Tour keep their status colours until [#785](https://github.com/eizedev/powershell-universal-components/issues/785).

### Consequences

- Good: a type looks the same in every module that follows, and a new use starts from its job.
- Good: tests measure the distances of the shared colours, and find common status names with a colour of
  their own in a stylesheet.
- Bad: apps without colours of their own look different after the update.
- Bad: a status colour can be close to a type's colour. The orange is the second colour of the row in the light theme,
  and some reds and greens are near a type too. A status therefore needs its text or symbol.
