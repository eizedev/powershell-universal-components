---
title: A survey definition runs no code
description: A survey definition holds no script, its HTML is cleaned, and it loads only from the PSU server and the addresses an app allows. It still acts as the reader, so apps take definitions only from people they trust.
status: accepted
date: 2026-12-23
---

# 0014 A survey definition runs no code

Sources: [#585](https://github.com/eizedev/powershell-universal-components/issues/585),
[#573](https://github.com/eizedev/powershell-universal-components/issues/573)

## Context and Problem Statement

Every form of the survey module is a SurveyJS definition ([0013](0013-a-form-module-next-to-psus-own-form.md)). It is
data that can be stored, shared and generated, and SurveyJS lets it show HTML, load lists and pictures from any
address and send the reader to another page. What may a definition do in an app?

## Considered Options

- Trust it like the app's own script.
- Allow no HTML and no addresses.
- Run nothing of it, clean its HTML, and let the app name the addresses it may load from.

## Decision Outcome

Chosen option: run nothing, clean the HTML, and load only from named addresses (#585).

- A definition holds no PowerShell. The app adds list scripts by field name.
- Its HTML is shown without scripts, forms and styles. Lists, pictures and videos load from the PSU server and
  from the addresses in `-AllowedUrl` only.
- Unknown keys, types and broken expressions stop the command with the place in the JSON.
- What happens after Finish is the app's decision: keys that would leave the page or send answers elsewhere are
  left out.

### Consequences

- Good: a definition never runs code in the app or in the browser.
- Bad: it still acts with the reader's sign-in on the PSU server, so an app takes definitions only from people it
  trusts. The docs say so.
- Bad: a new SurveyJS version can add keys, so the list of known keys is updated with it.
