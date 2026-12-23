---
title: A form module next to PSU's own form
description: The survey module is for forms whose fields depend on each other or that take several entries, New-UDForm stays the choice for the rest. It builds on the SurveyJS Form Library, and every form is a SurveyJS definition.
status: accepted
date: 2026-12-23
---

# 0013 A form module next to PSU's own form

Sources: [#585](https://github.com/eizedev/powershell-universal-components/issues/585),
[#573](https://github.com/eizedev/powershell-universal-components/issues/573)

## Context and Problem Statement

PSU has `New-UDForm` and `New-UDStepper`. A form whose lists and steps follow earlier answers needs scripts, session
variables and redrawn parts around every field there (#585). The other modules add what PSU does not have. This one
stands beside something PSU has, so it needs a clear border.

## Considered Options

- Helper commands around `New-UDForm` and `New-UDStepper`.
- A form engine of our own.
- The SurveyJS Form Library with PowerShell commands that write its JSON.

## Decision Outcome

Chosen option: the SurveyJS Form Library with commands that write its JSON (#585).

- The module is for fields, lists and steps that depend on each other, and for several entries in one request. The docs say when PSU's own form is enough.
- Every form is a SurveyJS definition with SurveyJS's own keys only. The library is wrapped, not patched. Its paid
  products are not part of the module.
- What a definition may do is a decision of its own: [0014](0014-a-survey-definition-runs-no-code.md).

### Consequences

- Good: a form can move between a script, a file and SurveyJS's tools; conditions need no call to the server.
- Bad: a form cannot hold PSU's own controls.
