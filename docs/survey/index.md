---
title: Survey
hide:
  - toc
description: "New-UDSurvey - forms in PSU apps whose fields depend on each other: lists loaded from PowerShell, fields and steps that show only when they apply, checks, a review and JSON definitions."
---

# Survey

`New-UDSurvey` puts forms into PSU apps whose fields depend on each other. It is built on the
[SurveyJS Form Library](https://github.com/surveyjs/survey-library).

- A list loads from PowerShell as soon as the answers it needs are there.
- A field or a whole step shows only when it applies.
- The browser checks required fields, limits and patterns. Your script checks the rest and puts its
  message at the field.
- Fields can repeat, such as one entry per disk, and readers can review everything before they send it.

You write the form with PowerShell commands, or take a SurveyJS definition in JSON.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey).

[Try it live](../try.md#survey){ .md-button }

## What does a new virtual machine need?

--8<-- "examples/what-does-a-new-virtual-machine-need.md"

`-Content` holds the fields. `-VisibleIf` says when a field shows. `-OnFinish` runs in PowerShell when
the reader presses the last button, and finds the answers in `$EventData.Context` under the names of
the fields.

## When PSU's own form is enough

PSU comes with [`New-UDForm`](https://docs.devolutions.net/powershell-universal/apps/components/inputs/form)
and [`New-UDStepper`](https://docs.devolutions.net/powershell-universal/apps/components/navigation/stepper).
They need no extra module. Stay with them for a short form whose fields are always the same, and
whenever a form has to hold other PSU controls, such as an upload or a table.

| You need | PSU's own form | `New-UDSurvey` |
| --- | --- | --- |
| a few fields that are always there | yes | yes |
| any PSU control inside the form | yes | no, only [its own field types](fields.md#field-types) |
| a file upload | yes, `New-UDUpload` | no |
| a field that depends on another answer | your script redraws a part of the form | `-VisibleIf` at the field, without a call to the server |
| a list that depends on another list | your script redraws a part of the form | `-LoadOptions` at the field; the order follows from the script |
| a step that is left out when it does not apply | your script picks the next step | `-VisibleIf`, or an empty list |
| repeating entries, a review before sending | your own script | `-Repeat`, `-Review` |
| a form stored as data | JSON Schema with `-Schema` | [a SurveyJS definition](schema.md) with conditions and steps |

## Where to read on

| Page | What it covers |
| --- | --- |
| [Fields, groups and steps](fields.md) | the field types, checks, steps, groups, repeating entries, a form from table rows |
| [Fields that depend on each other](dependencies.md) | conditions, lists from PowerShell, the vCenter example step by step |
| [Events and drafts](events.md) | the scripts and what they get, messages at a field, `Set-UDSurvey`, drafts, security |
| [A form as JSON](schema.md) | SurveyJS definitions, their lists, HTML and addresses |
| [Themes](themes.md) | the `--psu-survey-*` properties, a form without cards, width |
| [Commands and parameters](reference.md) | every parameter, from the help |
| [Showcase app](demo.md) | a server request, a form from a table and a form from a file to click through |
