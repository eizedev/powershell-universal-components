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

In the PowerShell Gallery: [PowerShellUniversal.Component.Tour.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDTourShowcase
```

The app is a small portal for machines. All data is invented, and an order goes nowhere. Panels on each
page open the lines behind it.

## How does an app explain itself?

**Machines** starts the welcome tour on the first visit. It has five steps. In the fourth the
reader clicks **New machine**, and the last one is on the page that opens. After the tour, two hints wait at the buttons. **What needs me?** lights up the machine
that needs a restart: the window says why and links to the documentation.

The checklist at the bottom right is on every page. It starts both tours and ticks them off.

![The page Machines in the light theme: a step of the welcome tour points at the machine that needs a restart](../assets/tour-showcase-machines-light.png#only-light)
![The page Machines in the dark theme: a step of the welcome tour points at the machine that needs a restart](../assets/tour-showcase-machines-dark.png#only-dark)

After the tour, with the first hint and the checklist open:

![The page Machines in the light theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-light.png#only-light)
![The page Machines in the dark theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-dark.png#only-dark)

## How does someone learn a form?

**Order** has a form with three fields. **Show me how** starts a tour that waits for the site and the order, and checks the name:

- Another site than Lab gets a friendly message.
- PowerShell checks the name. Try `srv-web01`, which is taken.
- The last step points at the message that the order brings.

![The page Order in the light theme: the tour points at the field Name of an order form and says that srv-web01 is taken](../assets/tour-showcase-order-light.png#only-light)
![The page Order in the dark theme: the tour points at the field Name of an order form and says that srv-web01 is taken](../assets/tour-showcase-order-dark.png#only-dark)

How it works: [Steps the reader does](steps.md#steps-the-reader-does).

## What can each part do alone?

**Building blocks** has one card per part: a tour that goes on inside a modal, a PSU component in a window,
a tour with its own colours and texts, a hint that comes back, and a button that starts the welcome tour and the checklist over.

The tour that opened a modal and goes on in it:

![The page Building blocks in the light theme: a tour has opened a modal and points at the field Reason in it](../assets/tour-showcase-modal-light.png#only-light)
![The page Building blocks in the dark theme: a tour has opened a modal and points at the field Reason in it](../assets/tour-showcase-modal-dark.png#only-dark)

A highlight with a link in its window:

![The page Building blocks in the light theme: a highlight at the state of a machine says why it needs a restart, with a link to the documentation below the text](../assets/tour-showcase-highlight-light.png#only-light)
![The page Building blocks in the dark theme: a highlight at the state of a machine says why it needs a restart, with a link to the documentation below the text](../assets/tour-showcase-highlight-dark.png#only-dark)

The tour with its own colours and texts:

![The page Building blocks in the light theme: a tour with a green button dims the page in green](../assets/tour-showcase-look-light.png#only-light)
![The page Building blocks in the dark theme: a tour with a green button dims the page in green](../assets/tour-showcase-look-dark.png#only-dark)
