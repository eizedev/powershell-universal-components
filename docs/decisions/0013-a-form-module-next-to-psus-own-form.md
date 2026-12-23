---
title: A form module next to PSU's own form
description: The survey module is for forms whose fields depend on each other, New-UDForm stays the choice for the rest; a form is a SurveyJS definition that holds no script and loads only from allowed addresses.
status: accepted
date: 2026-12-23
---

# 0013 A form module next to PSU's own form

Sources: [#585](https://github.com/eizedev/powershell-universal-components/issues/585),
[#573](https://github.com/eizedev/powershell-universal-components/issues/573)

## Context and Problem Statement

PSU has `New-UDForm` and `New-UDStepper`. A form whose lists and steps follow earlier answers needs scripts, session
variables and redrawn parts around every field there (#585). The other modules add what PSU does not have. This one
stands beside something PSU has, so it needs a clear border. A form should also be data that can be stored, shared
and generated, which raises the question what such data may do in the reader's browser.

## Considered Options

- Helper commands around `New-UDForm` and `New-UDStepper`.
- A form engine of our own.
- The SurveyJS Form Library with PowerShell commands that write its JSON.

For a definition:

- Trust it like the app's own script.
- Allow no HTML and no addresses.
- Run nothing of it, clean its HTML, and let the app name the addresses it may load from.

## Decision Outcome

Chosen option: the SurveyJS Form Library with commands that write its JSON, and definitions that run
no code and load only from named addresses (#585).

- The module is for fields, lists and steps that depend on each other. The docs say when PSU's own form is enough.
- Every form is a SurveyJS definition with SurveyJS's own keys only. The library is wrapped, not patched. Its paid
  products are not part of the module.
- A definition holds no PowerShell. The app adds list scripts by field name.
- HTML of a definition is shown without scripts, forms and styles. Lists, pictures and videos load from the PSU server and
  from the addresses in `-AllowedUrl` only.
- Unknown keys, types and broken expressions stop the command with the place in the JSON.
- What happens after Finish is the app's decision: keys that would leave the page or send answers elsewhere are
  left out.

### Consequences

- Good: a form can move between a script, a file and SurveyJS's tools; conditions need no call to the server.
- Good: a definition never runs code in the app or in the browser.
- Bad: it still acts with the reader's sign-in on the PSU server, so an app takes definitions only from people it
  trusts. The docs say so.
- Bad: a form cannot hold PSU's own controls.
- Bad: a new SurveyJS version can add keys, so the list of known keys is updated with it.
