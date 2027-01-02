---
title: A form as JSON
description: Show a SurveyJS definition with New-UDSurvey -Definition, load its lists from PowerShell or a web address, turn a form of commands into JSON, and what a definition may and may not do.
---

# A form as JSON

A form can also be data. SurveyJS describes a form as JSON, the definition. Use one when a form comes
from a file or a database, when somebody designs it outside PowerShell, or when you need a field type
the commands do not have. SurveyJS's visual form designer, Survey Creator, needs a paid licence when you build it into
an app. This module does not contain it and uses only the free Form Library.

--8<-- "examples/who-needs-access-to-which-share.md"

`-Definition` takes the place of `-Content`. Everything else stays: the events, drafts, `-Review`, and themes.
It takes JSON text, the lines of `Get-Content`, a hashtable, or an object:

```powershell
New-UDSurvey -Definition @{
    elements = @(
        @{ type = 'text'; name = 'host'; title = 'Host name'; isRequired = $true }
        @{ type = 'rating'; name = 'urgency'; title = 'Urgency'; rateMax = 5 }
    )
}
```

The incident review of the [showcase app](demo.md) is such a definition, read from a JSON file:

![A survey form in the light theme: the first of three steps of an incident review, with a list, a rating from 1 to 5 and a text field](../assets/survey-form-incident-light.png#only-light)
![A survey form in the dark theme: the first of three steps of an incident review, with a list, a rating from 1 to 5 and a text field](../assets/survey-form-incident-dark.png#only-dark)

The keys and types are SurveyJS's own, described in the
[SurveyJS documentation](https://surveyjs.io/form-library/documentation/design-survey/create-a-simple-survey).
The commands cover the common fields. A definition adds rating, ranking, matrix, image picker, signature, and
HTML. Files cannot be uploaded, and rich text (`richtext`) is not supported: a definition with such a question is an
error. The answer to a signature is a picture as text; only `-OnFinish` gets it. When the definition copies a
signature into another value, for example with `calculatedValues` or a trigger, every script gets that copy.

Readers sort a `ranking` by dragging, or with the arrow keys. With `rankDropdownEnabled` each entry also gets a list to
choose its rank from, which is easier on a phone:

```powershell
New-UDSurvey -Definition @{
    elements = @(
        @{ type = 'ranking'; name = 'prevention'; title = 'What would have helped most?'; rankDropdownEnabled = $true
            choices = 'An earlier alert', 'A tested rollback', 'Better documentation' }
    )
}
```

## Mistakes are found when the app loads

A key, type or function that SurveyJS does not know, a broken expression, and two fields of one name are errors
that name the place:

```text
The definition of the survey has errors:
pages[0].elements[0].titel: SurveyJS knows no key "titel" here.
```

Keys keep their case: `isRequired` is right, `isrequired` is an error. A condition that reads a field the form does
not have is a warning, since the condition never holds.

`New-UDSurvey` leaves out the keys that would send the reader to another page, set a cookie, or send answers to
SurveyJS's service, and says so in a warning. What happens after the form is up to your `-OnFinish`. It leaves out
`itemComponent` and `inputFieldComponent` in the same way: the module brings no components of your own.

- A `complete` trigger or a time limit ends the form through the same checks as the last button: a required field of a
  later step still has to be filled in. `timeLimit` works only together with `showTimer`.
- `backgroundImage` takes one address as text. `logo` and `imageLink` may have one per language.
- A `boolean` nobody has answered is empty, for conditions and for your scripts (`$null`). With `defaultValue: false` it
  starts off, as `New-UDSurveyField -Type Switch` does.
- A form can read at most 1000 different names in braces.

## Lists of a definition

JSON holds no script, so the scripts come with `-LoadOptions` of `New-UDSurvey`, by the name of the field:

```powershell
$clusters = @{ Berlin = 'BER-A', 'BER-B'; Hamburg = @('HAM-A') }
$definition = @'
{ "elements": [
    { "type": "dropdown", "name": "site", "title": "Site", "choices": ["Berlin", "Hamburg"], "isRequired": true },
    { "type": "dropdown", "name": "cluster", "title": "Cluster", "hideIfChoicesEmpty": true },
    { "type": "paneldynamic", "name": "disks", "title": "Disks", "templateElements": [
        { "type": "dropdown", "name": "store", "title": "Storage" } ] }
] }
'@
New-UDSurvey -Definition $definition -LoadOptions @{
    cluster       = { $clusters[[string]$EventData.Context.site] }
    'disks.store' = @{
        Script        = { [pscustomobject]@{ Id = 1; Name = 'Fast' }, [pscustomobject]@{ Id = 2; Name = 'Large' } }
        ValueProperty = 'Id'
        LabelProperty = 'Name'
    }
}
```

`'disks.store'` is the field `store` in the repeating group `disks`. The rules are the ones of
[the field's own `-LoadOptions`](dependencies.md#a-list-that-depends-on-an-answer).

A definition can also load a list from a web address with SurveyJS's `choicesByUrl`. The reader's browser fetches
it. It reaches your PSU server; any other address needs `-AllowedUrl`, as
[What a definition may do](#what-a-definition-may-do) says.

## From commands to JSON

`ConvertTo-UDSurveyDefinition` returns the JSON of a form you wrote with commands, to store it, share it or go on in
a SurveyJS tool:

```powershell
ConvertTo-UDSurveyDefinition -Content {
    New-UDSurveyField -Name host -Label 'Host name' -Required
    New-UDSurveyField -Name system -Type Select -Label 'System' -Options 'Windows', 'Linux'
}
```

A list script is not part of the JSON. A warning names the fields that need one in `-LoadOptions`.

## What a definition may do

**Use a definition only from people you trust.** It holds no code, and the module never runs a text of it as PowerShell
or JavaScript. Still, a definition works with the rights of the reader who opens the form:

- It can read the values you give in `-Context`, by naming them.
- It can send GET requests to any address of your PSU server, signed in as the reader.
- It can send what it reads, and the reader's answers, to an address in `-AllowedUrl`.

| Part | What it can do |
| --- | --- |
| lists and pictures from an address | load from your PSU server, and from what `-AllowedUrl` names |
| an address that redirects | a list fails; a picture or a video follows the redirect of an allowed server |
| links in HTML | lead to the same addresses, to `mailto:` and `tel:`, and open in a new tab |
| HTML | shows formatting, links and pictures; scripts, forms, inputs, and styles are removed |
| answers in HTML and titles | appear as text, never as HTML |
| names of fields, and names in braces in texts and conditions, not in values or the texts of options | decide which values of `-Context` reach the browser, and which answers your scripts get |

`-AllowedUrl` allows an address and everything below it:

```powershell
New-UDSurvey -AllowedUrl 'https://cmdb.example.com/api/' -Definition @{
    elements = @(
        @{ type = 'dropdown'; name = 'site'; title = 'Site'; choicesByUrl = @{ url = 'https://cmdb.example.com/api/sites'; valueName = 'code'; titleName = 'city' } }
    )
}
```

- A YouTube video needs the address of its player in `-AllowedUrl`: `https://www.youtube.com/`, also for a short link,
  or `https://www.youtube-nocookie.com/` for a link such as `https://www.youtube-nocookie.com/embed/<id>`. No other page
  opens in a frame.
- `__proto__`, `constructor`, and `prototype` cannot name a field, row, or column, or be the value of an option. In a
  definition and in `-Options` they are an error. In data they are left out: an option of a list that loads (with a
  warning in PSU's log, or in the browser's console for a web address), and a key of `-Context`.
- The other server must allow your PSU address to read the list (CORS). The browser asks it without a sign-in
  to that server.
- The address of a list may contain an answer, such as `.../clusters?site={site}`. That server then sees the answer.
- When the author must not see a column, leave it out of `-Context`: a condition that reads the name brings it to the
  browser.
- What the scripts get can still be forged: [Security](events.md#security).
