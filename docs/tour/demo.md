---
title: Tour showcase app
description: "PowerShellUniversal.Component.Tour.Demo - the showcase app of the tour module: a machine portal with a welcome tour over two pages, a guided first order, hints and a checklist."
---

# Tour showcase app

`PowerShellUniversal.Component.Tour.Demo` is the showcase app of the [tour module](index.md) as a module.
Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Tour.Demo   # installs the tour module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Tour.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDTourShowcase
```

The app is a small portal for machines. All data is invented, and an order goes nowhere. **Code of this
example** on each page opens the lines behind it.

## How does an app explain itself?

**Machines** starts the welcome tour on the first visit. It has five steps, and the last one is on the next
page. After the tour, two hints wait at the buttons, and **What needs me?** lights up one row of the table.

The checklist at the bottom right is on every page. It starts both tours and ticks them off.

## How does someone learn a form?

**Order** has a form with three fields. **Show me how** starts a tour that waits for each step:

- Another site than Lab gets a friendly message.
- PowerShell checks the name. Try `srv-web01`, which is taken.
- The last step points at the message that the order brings.

How it works: [Steps the reader does](steps.md#steps-the-reader-does).

## What can each part do alone?

**Building blocks** has one card per part: a tour that goes on inside a modal, a PSU component in a window,
a tour with its own colours and texts, a hint that comes back, and a button that forgets everything.
