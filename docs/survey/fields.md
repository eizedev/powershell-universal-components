---
title: Fields, groups and steps
description: The field types of New-UDSurvey, required fields, limits and patterns, steps, groups, repeating entries, a review, the form's own texts, and a form built from table rows.
---

# Fields, groups and steps

`-Content` of `New-UDSurvey` takes fields, groups of fields, and steps. Every field has a `-Name`. Your
scripts find its answer under that name in `$EventData.Context`. Names consist of letters, digits, and `_`,
do not start with a digit, and differ in more than case. SurveyJS uses `locale`, `self`, and `questioncount` itself, so
they are not allowed. `-Label` takes any text.

## Field types

| `-Type` | What the reader gets | The answer |
| --- | --- | --- |
| `Text` (default), `Multiline`, `Email` | one line, several lines, an email address | text |
| `Number`, `Slider` | a number field, a slider | a number |
| `Date`, `DateTime` | the browser's date picker | text: `2027-01-04`, `2027-01-04T18:30` |
| `Select`, `Radio`, `ButtonGroup` | a list, radio buttons, or buttons in a row, to choose one | the value of the option |
| `MultiSelect`, `Checkbox` | a list or checkboxes, to choose several | an array of values |
| `Switch` | an on/off switch | `$true` or `$false` |

`-Value` sets the answer the form starts with. `-HelperText` puts a note under the label. `-Placeholder`
shows a grey example in the empty field; it works for text, numbers, `Select`, and `MultiSelect`.
`-SameLine` puts a field beside the one before it when the window is wide enough.

A parameter that does not fit the type is an error when the app loads, such as `-Pattern` on a number.

## Options

A field to choose from needs `-Options` or `-LoadOptions`. `-Options` takes values, PSU's
`New-UDSelectOption`, or rows. For rows, name the columns:

```powershell
$sites = @(
    [pscustomobject]@{ Code = 'BER'; City = 'Berlin' }
    [pscustomobject]@{ Code = 'HAM'; City = 'Hamburg' }
)
New-UDSurvey -Content {
    New-UDSurveyField -Name site -Type Select -Label 'Site' -Options $sites -ValueProperty Code -LabelProperty City
}
```

The reader sees `Berlin`, your script gets `BER`. `-LoadOptions` loads the list from a script:
[Fields that depend on each other](dependencies.md#a-list-that-depends-on-an-answer).

## Checks in the browser

These checks run in the browser. The reader sees the message at the field and cannot go on until it is right.

| Parameter | Checks |
| --- | --- |
| `-Required` | there is an answer; a `Switch` must be on |
| `-RequiredIf` | there is an answer while [a condition](dependencies.md#conditions) holds |
| `-Minimum`, `-Maximum` | the smallest and largest number, or the earliest and latest date |
| `-Pattern`, `-PatternMessage` | the text matches a regular expression, and the message when it does not |

```powershell
New-UDSurvey -Content {
    New-UDSurveyField -Name change -Label 'Change number' -Required -Pattern '^CHG\d{7}$' -PatternMessage 'CHG and seven digits.'
    New-UDSurveyField -Name start -Type Date -Label 'Start' -Minimum (Get-Date)
    New-UDSurveyField -Name agree -Type Switch -Label 'I have told the users' -Required
}
```

The browser reads the pattern as a JavaScript regular expression. What only .NET knows, such as `(?i)`, is an
error. A check that needs your data belongs in [a script](events.md#check-a-step-or-the-whole-form).

## Steps

Put the fields into `New-UDSurveyStep` when the form is too long for one view. The form then shows the
progress, Back and Next. Back keeps all answers. A step leaves the form while its `-VisibleIf` does not hold,
or while all its fields are hidden.

`-Review` shows all answers once more before the last button. From there the reader can go back to
any step and change it.

```powershell
New-UDSurvey -Review -FinishText 'Request' -Content {
    New-UDSurveyStep -Name who -Label 'Who' -Content {
        New-UDSurveyField -Name account -Label 'Account' -Required
    }
    New-UDSurveyStep -Name why -Label 'Why' -Content {
        New-UDSurveyField -Name reason -Type Multiline -Label 'Reason'
    }
}
```

The review of an order of two servers in the [showcase app](demo.md):

![A survey form in the light theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-light.png#only-light)
![A survey form in the dark theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-dark.png#only-dark)

## Groups and repeating entries

`New-UDSurveyGroup` puts a title over fields that belong together, and one `-VisibleIf` hides them all.
With `-Repeat` one request takes several of the same thing, such as servers, accounts or rooms. The reader adds as
many entries as needed, between `-Minimum` and `-Maximum`, and each has its own fields:

--8<-- "examples/how-do-i-order-several-servers-in-one-request.md"

- The answer is an array with one object per entry: `$EventData.Context.servers[0].size`.
- When `-Context` brings fewer entries than `-Minimum`, the form adds new ones. `-Maximum` limits only what a reader
  adds: more entries from `-Context` stay.
- `{panelIndex}` in `-EntryTitle` is the number of the entry, `{panel.name}` an answer of it.
- A condition reads a field of the same entry as `$Item.<field>`.
- Without `-Maximum`, a reader can add 100 entries.
- With the commands, a group with `-Repeat` cannot stand in another one, such as several disks for each of several
  servers: the module stops with an error.

Each entry can also load its own list. The script reads the fields of its entry from `$EventData.Item`:

```powershell
$sizes = @{ Test = 'Small', 'Medium'; Production = 'Medium', 'Large' }
New-UDSurvey -Content {
    New-UDSurveyGroup -Name servers -Label 'Servers' -Repeat -Minimum 1 -Content {
        New-UDSurveyField -Name environment -Type Select -Label 'Environment' -Required -Options 'Test', 'Production'
        New-UDSurveyField -Name size -Type Select -Label 'Size' -Required -LoadOptions { $sizes[[string]$EventData.Item.environment] }
    }
}
```

## A form from a table

`New-UDSurveyField` also takes its parameters from the pipeline. So each row of a table can be a field:

```powershell
$rows = @(
    [pscustomobject]@{ Name = 'host'; Label = 'Host name'; Type = 'Text'; Required = $true; Options = $null }
    [pscustomobject]@{ Name = 'system'; Label = 'System'; Type = 'Select'; Required = $true; Options = 'Windows', 'Linux' }
    [pscustomobject]@{ Name = 'note'; Label = 'Note'; Type = 'Multiline'; Required = $false; Options = $null }
)
New-UDSurvey -Content { $rows | New-UDSurveyField }
```

An empty cell counts as not given. A CSV file holds only text, so turn `Required` into `$true` or `$false`, and split
`Options` into its values:

```powershell
$rows = @'
Name,Label,Type,Required,Options
host,Host name,Text,true,
system,System,Select,true,Windows|Linux
'@ | ConvertFrom-Csv | Select-Object Name, Label, Type, @{ Name = 'Required'; Expression = { $_.Required -eq 'true' } },
    @{ Name = 'Options'; Expression = { if ($_.Options) { $_.Options -split '\|' } } }
New-UDSurvey -Content { $rows | New-UDSurveyField }
```

## Language and texts

The form's own texts, such as Next or the message at an empty field, follow the reader's browser.
`-Locale de` sets the language. Set it when your questions are in one language. English and German are included; other languages see English.
Change single texts with `-FinishText` and `-Labels`:

```powershell
New-UDSurvey -Locale en -FinishText 'Send' -Labels @{ next = 'Continue'; back = 'Go back' } -Content {
    New-UDSurveyField -Name host -Label 'Host name' -Required
}
```

The names `-Labels` takes are in the [reference](reference.md#new-udsurvey).
