---
title: Survey
hide:
  - toc
description: "New-UDSurvey - forms in PSU apps whose fields depend on each other: several servers in one request, lists loaded from PowerShell, fields and steps that show only when they apply, checks, a review and JSON definitions."
---

# Survey

`New-UDSurvey` puts forms into PSU apps whose fields depend on each other. It is built on the
[SurveyJS Form Library](https://github.com/surveyjs/survey-library) and complements
[PSU's own form and stepper](#next-to-psus-own-form).

- One request takes several servers, accounts or rooms, each with its own fields and lists:
  [How do I order several servers in one request?](fields.md#groups-and-repeating-entries)
- A list loads from PowerShell as soon as the answers it needs are there.
- A field or a whole step shows only when it applies.
- The browser checks required fields, limits and patterns. Your script checks the rest and puts its
  message at the field.
- Readers review all answers before they send them, and go back to any step.

You write the form with PowerShell commands. Or take a [SurveyJS definition](schema.md) in JSON: it adds ranking,
matrix, image picker, and signature.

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

## Next to PSU's own form

PSU comes with [`New-UDForm`](https://docs.devolutions.net/powershell-universal/apps/components/inputs/form)
and [`New-UDStepper`](https://docs.devolutions.net/powershell-universal/apps/components/navigation/stepper).
`New-UDSurvey` does not replace them. Take it for what the first rows show, and PSU's own for the last ones: they need
no extra module.

| You need | `New-UDSurvey` | PSU's own form and stepper |
| --- | --- | --- |
| several servers in one request | `-Repeat`: every field type, with conditions and lists from PowerShell per entry | `New-UDForm -Schema` with an array: text, numbers, yes or no, and fixed lists |
| a list that depends on another list | `-LoadOptions` at the field; the order follows from the script | your script redraws a part of the form |
| a field that depends on another answer | `-VisibleIf` at the field, without a call to the server | your script redraws a part of the form |
| a step that does not apply | leaves the form by itself: `-VisibleIf`, or an empty list | your script sends the reader past it: `New-UDValidationResult -ActiveStep` |
| a message from your script | at the field, or above the step | below the fields of the form, or at the step |
| a review before sending | `-Review` | a last step you write |
| a form stored as data | [a SurveyJS definition](schema.md) with conditions, steps and checks | JSON Schema with `-Schema`, for the fields of one form |
| ranking, matrix, image picker, signature | in a definition | no control for it |
| a few fields that are always there | yes | yes |
| steps in any order | no, Back and the review | `New-UDStepper -NonLinear` |
| any PSU control inside, such as a table or a file upload | no, only [its own field types](fields.md#field-types) | yes |
| a form for the parameters of a script | no | `New-UDForm -Script` |

## Where to read on

| Page | What it covers |
| --- | --- |
| [Fields, groups and steps](fields.md) | the field types, checks, steps, groups, repeating entries, a form from table rows |
| [Fields that depend on each other](dependencies.md) | conditions, lists from PowerShell, the vCenter example step by step |
| [Events and drafts](events.md) | the scripts and what they get, messages at a field, `Set-UDSurvey`, drafts, security |
| [A form as JSON](schema.md) | SurveyJS definitions, their lists, HTML and addresses |
| [Themes](themes.md) | the `--psu-survey-*` properties, a form without cards, width |
| [Commands and parameters](reference.md) | every parameter, from the help |
| [Showcase app](demo.md) | a server request, an order of several servers (`/order`), a form from a table and a form from a file to click through |
