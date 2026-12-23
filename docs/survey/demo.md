---
title: Survey showcase app
description: "PowerShellUniversal.Component.Survey.Demo - the showcase app of the survey module: a server request with dependent lists and steps, a form from table rows and a form from a JSON file."
---

# Survey showcase app

`PowerShellUniversal.Component.Survey.Demo` is the showcase app of the [survey module](index.md) as a
module. Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Survey.Demo   # installs the survey module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Survey.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Survey.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDSurveyShowcase
```

Each of the three pages answers one question.

## How does a step show only when it applies?

![Server page in the light theme: four steps, the last one Storage with two disks, each with a size and a list of datastores that names their free space](../assets/survey-showcase-server-light.png#only-light)
![Server page in the dark theme: four steps, the last one Storage with two disks, each with a size and a list of datastores that names their free space](../assets/survey-showcase-server-dark.png#only-dark)

**Server** is a request for a virtual machine:

- Production asks for a change number, the other environments do not.
- The lab has no datacenters, so the datacenter step goes. A cluster list shows only what the chosen
  place has, a datastore list only what has room for the disk.
- Another vCenter clears the operating system, because each has its own templates.
- PowerShell checks the server name on **Next**, and the disks together on **Review**. Its message
  stands at the field.
- The draft is saved with every step. Reload the page and go on where you were.

How it works: [Fields that depend on each other](dependencies.md) and [Events and drafts](events.md).

## Can a form come from a table?

![Onboarding page in the light theme: a form with name, first day, contract, company and contract end, and below it the table rows it is built from](../assets/survey-showcase-onboarding-light.png#only-light)
![Onboarding page in the dark theme: a form with name, first day, contract, company and contract end, and below it the table rows it is built from](../assets/survey-showcase-onboarding-dark.png#only-dark)

**Onboarding** announces a new colleague. Each field is a row of a CSV file, with its step, type,
options and condition. The page shows the rows below the form. Rows of a SQL query work the same way:
[A form from a table](fields.md#a-form-from-a-table).

## Can a form come from a JSON file?

![Incident review page in the light theme: a service list, a rating from 1 to 5 and a question that shows for a severe incident, and below it the JSON definition](../assets/survey-showcase-incident-light.png#only-light)
![Incident review page in the dark theme: a service list, a rating from 1 to 5 and a question that shows for a severe incident, and below it the JSON definition](../assets/survey-showcase-incident-dark.png#only-dark)

**Incident review** is a SurveyJS definition. It uses question types that have no command: a rating, a
table and a ranking. The list of services comes from PowerShell: [A form as JSON](schema.md).

## Before you copy it

- All data is invented. A finished form shows what PowerShell received and sends it nowhere.
- A reader can send other answers than the form offers. Every script checks an answer against the data
  before it uses it; keep these checks in your own app.
- The draft stays in the server's memory for the reader's session (`$Session`) and ends with it. The
  app writes nothing to disk and has no sign-in.
- The checks are script blocks in variables. PSU does not hand the functions of a script that a module
  runs to its pages. In an app of your own they can be functions.

The source of the app is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Survey.Demo/Apps/Showcase.ps1);
copy parts of it into your own apps.
