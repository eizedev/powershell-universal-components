---
title: Survey showcase app
description: "PowerShellUniversal.Component.Survey.Demo - the showcase app of the survey module: a server request with dependent lists and steps, several servers in one request, a form from table rows and a form from a JSON file."
---

# Survey showcase app

`PowerShellUniversal.Component.Survey.Demo` is the showcase app of the [survey module](index.md) as a
module. Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey.Demo   # installs the survey module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDSurveyShowcase
```

Each of the four pages answers one question. **Code of this example** below the form opens the lines or the
file behind it. Whether you need the module for your form at all:
[Next to PSU's own form](index.md#next-to-psus-own-form).

## How does a step show only when it applies?

![Server page in the light theme: the lab is chosen, the steps are Purpose, vCenter, Machine and Storage without a datacenter, and the open panel Code of this example shows the datacenter step with -HideWhenEmpty](../assets/survey-showcase-server-light.png#only-light)
![Server page in the dark theme: the lab is chosen, the steps are Purpose, vCenter, Machine and Storage without a datacenter, and the open panel Code of this example shows the datacenter step with -HideWhenEmpty](../assets/survey-showcase-server-dark.png#only-dark)

**Server** is a request for a virtual machine:

- The lab has no datacenters, so its list is empty and the Datacenter step disappears. `-HideWhenEmpty`
  at the only field of the step does this.
- A cluster list shows only what the chosen place has, a datastore list only what has room for the disk.
- Another vCenter clears the operating system, because each has its own templates.
- Production asks for a change number, the other environments do not.
- PowerShell checks the server name on **Next**, and the disks together on **Review**. Its message
  stands at the field.
- The draft is saved whenever you go to another step or to the review. What you type on a step is not
  saved before that.

How it works: [Fields that depend on each other](dependencies.md) and [Events and drafts](events.md).

## How do I order several servers in one request?

**Server order** has one entry per server, which the reader adds and removes. PSU's
[`New-UDForm -Schema`](https://docs.devolutions.net/powershell-universal/apps/components/inputs/form#arrays)
can repeat entries too. This page adds:

- The list of sizes comes from PowerShell for the environment of that server.
- Only a server for Production asks for a maintenance window.
- Two servers with the same name are refused, and the message stands at the second one.
- A review shows all servers before the reader sends them.

`-OnFinish` checks every server again and shows one request per server. How it works:
[Groups and repeating entries](fields.md#groups-and-repeating-entries).

![A survey form in the light theme: the second server has the name of the first one, and the message from PowerShell stands at its field](../assets/survey-form-refused-light.png#only-light)
![A survey form in the dark theme: the second server has the name of the first one, and the message from PowerShell stands at its field](../assets/survey-form-refused-dark.png#only-dark)

![A survey form in the light theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-light.png#only-light)
![A survey form in the dark theme: the review before the order is sent, with all answers for both servers](../assets/survey-form-review-dark.png#only-dark)

## Can a form come from a table?

![Onboarding page in the light theme: External is chosen and the fields company and contract end show, and the open panel Code of this example shows the CSV file with these two rows and their condition](../assets/survey-showcase-onboarding-light.png#only-light)
![Onboarding page in the dark theme: External is chosen and the fields company and contract end show, and the open panel Code of this example shows the CSV file with these two rows and their condition](../assets/survey-showcase-onboarding-dark.png#only-dark)

**Onboarding** announces a new colleague. Each field is a row of a CSV file, with its step, type,
options and condition. The page reads the file when it opens, so a new row is a new field. Rows of a SQL
query work the same way: [A form from a table](fields.md#a-form-from-a-table).

A condition is a cell such as `contract=External` or `place=Home|Both`. `Onboarding.Data.ps1` makes two
things of it: `-VisibleIf` for the browser and the check on the server. It reads the types and columns this
form needs, not all of `New-UDSurveyField`. Anything else in the file stops the page with an error that
names what is wrong, so no answer goes unchecked.

## Can a form come from a JSON file?

![Incident review page in the light theme: a service list, a rating from 1 to 5 and a question that shows for a severe incident, and the open panel Code of this example shows the JSON definition with the rating](../assets/survey-showcase-incident-light.png#only-light)
![Incident review page in the dark theme: a service list, a rating from 1 to 5 and a question that shows for a severe incident, and the open panel Code of this example shows the JSON definition with the rating](../assets/survey-showcase-incident-dark.png#only-dark)

**Incident review** is a SurveyJS definition. It uses question types that have no command: a rating, a
table and a ranking with a list to choose each rank from. The list of services comes from PowerShell: [A form as JSON](schema.md).

The page reads the file when it opens, so a changed text or choice needs no restart. A new question also needs
its check in `Incident.Data.ps1`. Until it has one, the page stops with an error that names the question. A new
rule for a known question, such as `isRequired`, needs its check there too: the page does not notice a missing one.

## Before you copy it

- All data is invented. A finished form shows the checked answers and sends them nowhere.
- A reader can send other answers than the form offers, so each `-OnFinish` takes three steps. Keep all of
  them in your own app:
    1. Refuse an answer of the wrong kind, such as a list for a text field or `perhaps` for a switch.
    2. Give every answer its type: a switch is true or false, a number a number, no answer `$null`.
    3. Check the values. 9.5 GB is refused here, it does not become 10.
- The checks are functions in a file per page, and each script that checks loads that file first. PSU hands a script
  only the variables it names itself. Do not keep a check as a script block in a variable: with several
  readers at the same time its result gets lost, and wrong answers pass.
- The draft stays in the server's memory for the reader's session (`$Session`) and ends with it. The
  app writes nothing to disk and has no sign-in.

### Copy a page

The source of the app is in
[Apps](https://github.com/eizedev/powershell-universal-components/tree/HEAD/modules/PowerShellUniversal.Component.Survey.Demo/Apps).
For a page in your own app, take:

- the file of the page, such as `Server.ps1`, and the one with its data and checks, such as `Server.Data.ps1`
- `Answers.ps1`, which all checks use
- the layout values at the top of `Showcase.ps1`: `$column`, `$question` and `$codeBlock`
- for the order also `Server.Data.ps1`, for the other two forms `onboarding-form.csv` or `incident-form.json`

Leave out what is marked "only for the showcase": it shows the code of the page.

Keep the files together in one folder. Each page file returns a page and finds its data next to itself, so load
it from your app's script instead of pasting it:

```powershell
# the three layout values stand here, above New-UDApp
New-UDApp -Title 'Requests' -Pages @(
    . '<folder>/Server.ps1'
)
```
