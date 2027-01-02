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
- With `-Review`, readers see all answers once more before they send them, and can go back to any step.

You write the form with PowerShell commands. Or take a [SurveyJS definition](schema.md) in JSON: it adds ranking,
matrix, image picker, and signature.

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/survey-light.webp" aria-label="Film: an order for two servers" aria-describedby="film-survey">
<source src="../assets/films/survey-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/survey-dark.webp" aria-label="Film: an order for two servers" aria-describedby="film-survey">
<source src="../assets/films/survey-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-survey">Film without sound: a command adds a field that shows only for production. In the form, the first server gets a name, an environment and a size. The second one is for production, so the form now asks for a maintenance window. It has the same name by mistake, and PowerShell refuses it. With the right name comes the review, then the order. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/server-order.ps1">server-order.ps1</a>.</figcaption>
</figure>

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#survey){ .md-button }

![A survey form in the light theme: an order of two servers, the second one for production with a maintenance window](../assets/survey-form-order-light.png#only-light)
![A survey form in the dark theme: an order of two servers, the second one for production with a maintenance window](../assets/survey-form-order-dark.png#only-dark)

![A survey form in the light theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-light.png#only-light)
![A survey form in the dark theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-dark.png#only-dark)

## What does a new virtual machine need?

--8<-- "examples/what-does-a-new-virtual-machine-need.md"

`-Content` holds the fields. `-VisibleIf` says when a field shows. `-OnFinish` runs in PowerShell when
the reader presses the last button, and finds the answers in `$EventData.Context` under the names of
the fields.

## Next to PSU's own form

PSU comes with [`New-UDForm`](https://docs.devolutions.net/powershell-universal/apps/components/inputs/form)
and [`New-UDStepper`](https://docs.devolutions.net/powershell-universal/apps/components/navigation/stepper).
`New-UDSurvey` does not replace them. PSU's own form is enough, and needs no extra module, for one entry whose fields
are always the same, or for the parameters of a script. Use it too when the form must hold other PSU controls, such as a
table or a file upload: `New-UDSurvey` cannot. `New-UDSurvey` is for a form whose fields, lists and steps depend on each
other, or that takes several entries.

| You need | `New-UDSurvey` | PSU's own form and stepper |
| --- | --- | --- |
| several servers in one request | `-Repeat`: every field type, with conditions and lists from PowerShell per entry | `New-UDForm -Schema` with an array: text, numbers, yes or no, and fixed lists, also with `dependencies` per entry, but without `-OnValidate`. Or rows your script draws |
| a list or a field that depends on an answer | `-LoadOptions` and `-VisibleIf` at the field, also on the same step | in a later step, `New-UDStep -OnLoad` builds it from the answers so far; on the same step or form, your script redraws that part. With `New-UDForm -Schema`, `dependencies` does it for fixed choices |
| a step that does not apply | leaves the form by itself: `-VisibleIf`, or empty lists with `-HideWhenEmpty` | your script sends the reader past it: `New-UDValidationResult -ActiveStep` |
| a message from your script | at the field, or above the step | below the fields of the form, or at the step |
| a review before sending | `-Review` | a last step you write |
| a form stored as data | [a SurveyJS definition](schema.md) with conditions, steps and checks | JSON Schema with `-Schema`: one page, no steps |
| ranking, matrix, image picker, signature | in a definition | not among the controls a form takes |
| your script checks while the reader types | no, only on Next and before sending | `New-UDForm -OnValidate` |
| a Cancel button, such as in a modal | no | `-OnCancel` |
| steps in any order | back to any step, forward only through the checks | `New-UDStepper -NonLinear` |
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
| [Showcase app](demo.md) | a server request, an order of several servers, a form from a table and a form from a file to click through |
