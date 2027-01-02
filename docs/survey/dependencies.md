---
title: Fields that depend on each other
description: Show, require and enable fields by condition, load lists from PowerShell that follow earlier answers, and leave out steps that do not apply, with a vCenter example step by step.
---

# Fields that depend on each other

A request for a virtual machine shows the problem. The reader picks a vCenter. Some vCenters have
datacenters, some have none. The clusters depend on both answers. With `New-UDSurvey` each field says
what it needs, and the form works out the rest:

--8<-- "examples/which-cluster-can-take-the-new-machine.md"

What happens, step by step:

1. The list of datacenters needs the vCenter, because its script reads `$EventData.Context.vcenter`. It
   loads when the reader has chosen one.
2. For `vc-lab` the script returns nothing. `-HideWhenEmpty` hides the field. Its step then has no
   visible field left, so the form leaves the step out.
3. The list of clusters reads the vCenter and the datacenter. It loads when both are known, or when it is
   clear that there is no datacenter.
4. When the reader goes back and changes the vCenter, both lists load again. An answer stays only if the new
   list still offers it.
5. `-OnFinish` checks the cluster once more, because [answers can be forged](events.md#security).

## A list that depends on an answer

`-LoadOptions` runs in PowerShell and returns the options: values, `New-UDSelectOption`, or rows with
`-ValueProperty` and `-LabelProperty`.

```powershell
New-UDSurvey -Content {
    New-UDSurveyField -Name folder -Type Select -Label 'Folder' -Required -Options '/usr', '/etc'
    New-UDSurveyField -Name entry -Type Select -Label 'Entry' -ValueProperty FullName -LabelProperty Name -LoadOptions {
        if ($EventData.Context.folder -in '/usr', '/etc') {
            Get-ChildItem $EventData.Context.folder | Select-Object -First 20 -Property Name, FullName
        }
    }
}
```

The module reads the script to find the fields it depends on. Write `$EventData.Context.<field>` directly.
When the script reads the answers another way, name the fields with `-DependsOn`:

```powershell
New-UDSurvey -Content {
    New-UDSurveyField -Name site -Type Select -Label 'Site' -Required -Options 'Berlin', 'Hamburg'
    New-UDSurveyField -Name rack -Type Select -Label 'Rack' -DependsOn site -LoadOptions {
        $answers = $EventData.Context
        1..3 | ForEach-Object { "$($answers.site) $_" }
    }
}
```

In a repeating group, the script reads a field of the same entry as `$EventData.Item.<field>`.

**When a list loads.** It waits for the fields it depends on that are required or have a list of their own.
Any other field that is empty or hidden arrives as `$null`. A `Switch` nobody has touched is off: `$false`.
A `boolean` of a [definition](schema.md#mistakes-are-found-when-the-app-loads) without a `defaultValue` is `$null`.
Two lists that wait for each other are an error when the app loads. Next waits until the lists of the step
are there.

**When the script fails.** The reader sees "The list could not be loaded." and Try again. The error text
goes to PSU's log only. In an old tab [the line says to reload the page](events.md#when-a-script-fails) instead.

**What the script can use.** It sees the variables of the app and of the page, and the functions of the app.
Define such a function at the top of the app's own script, above `New-UDApp`. A list script does not see a function you
define inside the page, or the variable of a loop around the field. An app that a module brings, like the showcase app,
cannot do it this way: PSU does not hand its functions on.

## Which answers stay

When a list changes, an answer that the new list still offers stays, and any other is dropped. An answer from
`-Context`, `Set-UDSurvey` or `-Value` whose list waits for another field counts only once that field is answered. Two
parameters clear more:

| Parameter | What it does |
| --- | --- |
| `-ClearOn vcenter` at a field | clears this answer whenever `vcenter` changes or becomes empty |
| `-ClearDependent` at `New-UDSurvey` | clears every answer whose list depends on a field that changes |

`-ClearOn` also works for a field without a list, such as a note that only fits the old choice.

## Conditions

`-VisibleIf` shows a field, a group or a step only while a condition holds. `-RequiredIf` makes a field
mandatory, and `-EnableIf` allows input.

```powershell
New-UDSurvey -Content {
    New-UDSurveyField -Name stage -Type ButtonGroup -Label 'Stage' -Options 'Test', 'Production' -Value 'Test'
    New-UDSurveyField -Name change -Label 'Change number' -Required -VisibleIf { $Context.stage -eq 'Production' }
    New-UDSurveyField -Name cpu -Type Number -Label 'CPUs' -Value 2 -Minimum 1 -Maximum 64
    New-UDSurveyField -Name reason -Label 'Why so many?' -RequiredIf { $Context.stage -eq 'Test' -and $Context.cpu -gt 8 }
}
```

A condition looks like PowerShell, but it never runs there. The module translates it, and the browser
evaluates it whenever an answer changes. That is why it knows only these parts:

- `$Context.<field>` for an answer, and `$Item.<field>` for one of the same entry in a repeating group
- fixed values, such as `'Production'`, `8`, `$true`, and `$null`. Write a number without quotes. A value
  in quotes compares texts: `'3.1'` is not the answer `3.10`. Equal ignores case and spaces at the ends. Larger and
  smaller go by character code: `10` comes before `'9'`, and `Z` before `'a'`. Two fields, and a `Number` field with
  a value in quotes, compare as numbers when both sides look like one.
- `-eq`, `-ne`, `-gt`, `-ge`, `-lt`, `-le`, `-in`, `-contains`, `-and`, `-or`, `-not`, and brackets

Variables and commands are an error when the app loads, and so is a field name the form does not have.
`-contains` is for `MultiSelect` and `Checkbox`, which compare with no single value by `-eq` and the like. A larger or smaller comparison never holds while the field is
empty. A string instead of a script block is a
[SurveyJS expression](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic). There
`{version} = '3.1'` also holds for `3.10`; `{#version}` compares the text.

**Condition or list script?** In a condition write `$Context.stage`, in `-LoadOptions` and the other scripts
`$EventData.Context.stage`. The first is evaluated in the browser, the second in PowerShell.

Hidden fields give no answer: your scripts do not get them, and they are not checked. The browser keeps
what the reader typed, and it is back when the field shows again.
