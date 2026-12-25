---
title: Tours are remembered in the browser
description: The tour module keeps what a reader has seen in the browser's local storage, or nowhere. The PSU database and own scripts can become further values of -Storage later.
status: proposed
date: 2026-12-25
---

# 0015 Tours are remembered in the browser

Source: [#627](https://github.com/eizedev/powershell-universal-components/issues/627)

## Context and Problem Statement

A tour that starts by itself has to know who has seen it, and a checklist which steps are done. The pivot module
keeps its views in the browser, in the PSU database or through scripts of the app. Where does the tour module keep
its state?

## Considered Options

- The browser only.
- The browser, the PSU database and scripts of the app, from the first version on.

## Decision Outcome

Chosen option: the browser only, because a tour works there without a sign-in, a database or a call to the server
before the first window opens. The issue asks for the other places too; they are
[#647](https://github.com/eizedev/powershell-universal-components/issues/647).

- `-Storage LocalStorage` is the default, and `None` keeps only the step of a tour on its way to another page once the page loads again.
- Further places become further values of `-Storage`. An app that names none keeps the browser.

### Consequences

- Good: nothing to set up, and nothing about a reader is stored on the server.
- Bad: another browser or device shows the tour again, and nobody can see or reset it for someone else.
- Bad: readers who share a browser profile share the state, unless the app sets `-StorageKey`.
