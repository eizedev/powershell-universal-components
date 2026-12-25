---
title: Key figures
description: "New-UDNumber shows a key figure that rolls to its value, with a format, a change and an icon; New-UDNumberGroup puts several side by side."
---

# Key figures

`New-UDNumber` shows one value large, with a label and what has changed. The number rolls from zero when it comes into
view, and from the old to the new value when it changes. `New-UDNumberGroup` puts several side by side in equal columns,
as many as fit, four of them two by two where a row is too narrow, and below each other on a phone. The [start page of this module](index.md) shows a group.

## What did the servers cost in December?

--8<-- "examples/what-did-the-servers-cost-in-december.md"

## Formats

`-Format` takes the same names as the [charts](../echarts/formats.md), such as `percent:1`, `currency:EUR`, `bytes` or
`compact`. The language of the separators comes from `-Locale`, or from the browser. A value that is a text or a size in
bytes appears at once, without rolling. `-Duration` sets how long it rolls, in milliseconds, and `-NoAnimation` switches it off.
The digits roll up for a rise and down for a fall, or always one way with `-Direction Up` or `Down`.

`-Prefix` and `-Suffix` put a text of your own before and after the value.

## The change

`-Change` takes the difference to an earlier value. An arrow shows its direction, and the colour whether it is good news:
up is good, and with `-LowerIsBetter` down is. `-ChangeText` says since when. `-ChangeFormat` writes the change in another
format than the value.

## A value that stays current

Put the number into PSU's `New-UDDynamic`. It keeps its place, and only its digits roll:

```powershell
New-UDDynamic -AutoRefresh -AutoRefreshInterval 10 -Content {
    New-UDNumber -Id 'jobs' -Value (Get-PSUJob -Status Running).Count -Label 'Running jobs'
}
```

Give the number a fixed `-Id`. Without one, each refresh draws a new number, which rolls from zero.

A script can also set the value: `Set-UDElement -Id 'jobs' -Properties @{ value = 12 }`. In the same way it sets `change`, `changeText`,
`label` and `text`.

## Inside your own card

With `-NoCard` the number leaves out its card. In a `New-UDStack` with `-Direction row`, the numbers share the width.

```powershell
New-UDCard -Title 'Costs' -Content {
    New-UDNumber -Value 48250.5 -Label 'December' -Format 'currency:EUR' -NoCard
}
```

## Events

`-OnClick` makes the whole number a button. `$EventData` has `id`, `value` and `label`.
