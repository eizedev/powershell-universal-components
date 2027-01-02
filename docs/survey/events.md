---
title: Events and drafts
description: What the scripts of New-UDSurvey get, how to check a step and show a message at a field, how to save and restore a draft, how to change a form from outside, and what to check for security.
---

# Events and drafts

Three scripts run in PowerShell while a reader fills in the form. Each gets the answers in
`$EventData.Context`, under the names of the fields.

| Parameter | When it runs | `$EventData` |
| --- | --- | --- |
| `-OnValidateStep` | on Next, and before the form is sent | `Context`, `CurrentStep` |
| `-OnStepChange` | after every change of step, also on Back | `Context`, `CurrentStep`, `PreviousStep` |
| `-OnFinish` | when the reader presses the last button and every check is passed | `Context` |

--8<-- "examples/what-does-each-script-get.md"

- `Context` holds the visible answers only. An answer the reader left out is not there and reads as `$null`.
  A row of a table keeps what you gave it beside the fields of the table, such as an `id`.
- Dates are text: `2027-01-04`, with a time `2027-01-04T18:30`. Turn them into a date with
  `[datetime]$EventData.Context.from`.
- `CurrentStep` and `PreviousStep` are the `-Name` of the step.
- The scripts can use the variables of the page and of the app's own script, and the functions at the top of that
  script. They do not see a function you define inside the page. In an app that a module runs they see the page's
  variables, but no functions: let the script load the file that holds them.

## Check a step or the whole form

`-OnValidateStep` checks what only your server knows, before the reader goes on. Return nothing when all is
well, or `New-UDSurveyError`. The form shows the message at the field and stays filled. A forged request can skip
this script, so `-OnFinish` repeats every check that must hold.

```powershell
$taken = 'web01', 'sql01'
New-UDSurvey -Content {
    New-UDSurveyStep -Name machine -Label 'Machine' -Content {
        New-UDSurveyField -Name name -Label 'Name' -Required
    }
    New-UDSurveyStep -Name why -Label 'Why' -Content {
        New-UDSurveyField -Name reason -Type Multiline -Label 'Reason'
    }
} -OnValidateStep {
    if ($EventData.CurrentStep -eq 'machine' -and [string]$EventData.Context.name -in $taken) {
        New-UDSurveyError -Field name -Message 'This name is taken.'
    }
} -OnFinish {
    [string]$name = $EventData.Context.name
    if ($name -in $taken) { return New-UDSurveyError -Field name -Message 'This name is taken.' }
    New-UDAlert -Severity success -Text "$name is requested."
}
```

- Without `-Field`, the message stands above the step.
- A field in a repeating entry is `servers[0].name`. The first entry is 0.
- Before the form is sent, `-OnValidateStep` runs for the last step, and again for a step only when an answer in it
  or in a step before it has changed. After a restored draft it runs for every step. So let it check, not save.
- Write a check into the script itself, or into a function in a file the script loads. Do not keep it as a script block
  in a variable: when several readers send at the same time, its result can get lost, and the form reports success.

`-OnFinish` returns one of three things:

| It returns | The reader sees |
| --- | --- |
| nothing | "Thank you. Your answers have been sent." |
| `New-UDSurveyError`, or PSU's `New-UDValidationResult` | the message; the form stays filled |
| PSU components, such as `New-UDAlert` | these components in place of the form |

A component is a hashtable. So every hashtable in the output goes to the browser, also one that comes from data, for
example from `ConvertFrom-Json -AsHashtable`, and the page shows it when it looks like a component. Text, numbers and
other data stay on the server. Give data to a command, such as the `-Text` of `New-UDAlert`, and leave none of it in the
output of the script: put it into a variable, or write `$null =` before the command.

## When a script fails

When `-OnFinish` or `-OnValidateStep` ends with an error, the form stays filled and says that it did not work. The reader
can try again. [A failed list](dependencies.md#a-list-that-depends-on-an-answer) shows its own message below its field.

**In an old tab no script runs**, because [PSU keeps only the pages a session used last](../pivot/saved-view.md#when-psu-forgets-an-open-page).
Finish, and Next with `-OnValidateStep`, then say that nothing was sent. A list that cannot load says so below its field.
The answers stay until the reload, so the reader can note them down. `-OnStepChange` saves no [draft](#save-and-restore-a-draft) there, and the form does not say so.

**A command that only writes an error does not end the script.** The form then says that all went well. Put
`$ErrorActionPreference = 'Stop'` at the top, so every error counts:

```powershell
New-UDSurvey -Content {
    New-UDSurveyField -Name path -Label 'Folder' -Required
} -OnFinish {
    $ErrorActionPreference = 'Stop'
    $folder = Get-Item -LiteralPath $EventData.Context.path
    New-UDAlert -Severity success -Text "Last change: $($folder.LastWriteTime)"
}
```

PSU itself shows the text of such an error to the reader as a toast. `New-PSUApp -DisableErrorToast` turns that
off for the app. The errors of list scripts show no such toast.

## Save and restore a draft

`-OnStepChange` runs with every step, so it is the place to save. `-Context` and `-ActiveStep` bring the
answers and the step back:

```powershell
$draft = $Session:AccessDraft
$start = @{}
if ($draft) { $start = @{ Context = $draft.Answers; ActiveStep = $draft.Step } }

New-UDSurvey @start -Content {
    New-UDSurveyStep -Name who -Label 'Who' -Content {
        New-UDSurveyField -Name account -Label 'Account' -Required
    }
    New-UDSurveyStep -Name why -Label 'Why' -Content {
        New-UDSurveyField -Name reason -Type Multiline -Label 'Reason' -Required
    }
} -OnStepChange {
    $Session:AccessDraft = @{
        Answers = $EventData.Context | ConvertTo-Json -Depth 5
        Step    = $EventData.CurrentStep
    }
} -OnFinish {
    $Session:AccessDraft = $null
    New-UDAlert -Severity success -Text 'Requested.'
}
```

The draft here stays in the server's memory for the reader's session and ends with it. To keep it longer, write it
to a table under `$User`. Without sign-in there is no `$User`: all readers would share one draft in that table.

- `-Context` takes a hashtable, an object, a row, or JSON. It wins over `-Value` of a field.
- Names match in any case, and so do options, except those of a list that a script or an address loads. An option
  the field does not show is cleared, so `-Required` asks for it.
- A `Switch` takes `$true` and `$false`, also as text or as 1 and 0. Any other value leaves it as it is.
- The lists of the form load again: [Which answers stay](dependencies.md#which-answers-stay).
- When a step of that name is gone from the form, `-ActiveStep` is an error. Check it first if your forms change.

## Change a form from outside

`Set-UDSurvey` changes a form on the page, for example from a button:

```powershell
New-UDButton -Text 'Fill in my office' -OnClick {
    Set-UDSurvey -Id 'order' -Context @{ site = 'Berlin'; note = $null }
}
New-UDSurvey -Id 'order' -Content {
    New-UDSurveyField -Name site -Type Select -Label 'Site' -Options 'Berlin', 'Hamburg'
    New-UDSurveyField -Name note -Label 'Note'
}
```

| Parameter | What it does |
| --- | --- |
| `-Context` | sets these answers and keeps the others; `$null` clears one, switches a `Switch` off and gives a repeating group its `-Minimum` of new entries |
| `-ActiveStep` | goes to a step |
| `-FieldError` | shows messages from `New-UDSurveyError` |
| `-ReloadOptions` | loads all lists again, for example after a new entry in your database |

`Get-UDElement -Id 'order'` returns `context` with the visible answers and `currentStep`.

## Security

**`$EventData` comes from the browser, and a reader can change it.** The checks in the form help honest
readers. They protect nothing. This holds for `-OnFinish`, `-OnValidateStep`, and every list script:

- compare an answer with what it may be before you use it, also when it came from a list;
- expect any type, also a list where the form has a text field: `[string]` makes it one text;
- check that this reader may do what they ask for;
- pass answers to a query as parameters, never as part of its text.

```powershell
$folders = @{ Finance = '/data/finance'; Projects = '/data/projects' }
New-UDSurvey -Content {
    New-UDSurveyField -Name area -Type Select -Label 'Area' -Required -Options ($folders.Keys | Sort-Object)
    New-UDSurveyField -Name file -Type Select -Label 'File' -Required -LoadOptions {
        # an area that is not in the table has no folder, so the script never opens another one
        $folder = $folders[[string]$EventData.Context.area]
        if ($folder) { (Get-ChildItem -LiteralPath $folder -File).Name }
    }
} -OnFinish {
    $folder = $folders[[string]$EventData.Context.area]
    if (-not $folder) { return New-UDSurveyError -Field area -Message 'Choose an area of the list.' }
    $file = [string]$EventData.Context.file
    if ($file -notin (Get-ChildItem -LiteralPath $folder -File).Name) {
        return New-UDSurveyError -Field file -Message 'Choose a file of the list.'
    }
    New-UDAlert -Severity success -Text "$file is requested."
}
```

**What reaches the browser.**

- Of `-Context`, only what the form uses: its fields, and the names its texts and conditions read in braces, such as `{owner}`.
  So a whole database row is fine there, as long as the form reads no column the reader must not see. Take braces out of
  a label, help text, or placeholder you make from data. Values, such as `-Value`, and the texts of options do not count.
- `Set-UDSurvey -Context` does not know the form. It sends everything you name.
- A list goes to the browser with values and labels, not with the other columns of its rows.
- Hidden fields stay in the browser, with their `-Value`. Hiding a field keeps nothing secret.

Use a definition in JSON only from people you trust:
[What a definition may do](schema.md#what-a-definition-may-do).
