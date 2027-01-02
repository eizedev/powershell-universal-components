---
title: Tour
hide:
  - toc
description: "New-UDTour - guided tours in PSU apps that remember who has seen them: steps the reader does in the app, highlights, hints and a checklist, over several pages and into modals."
---

# Tour

`New-UDTour` lets an app explain itself. A window points at one component after another and says what it
is for. It is built on [driver.js](https://driverjs.com/).

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/tour-light.webp" aria-label="Film: a checklist and a tour for the first day" aria-describedby="film-tour">
<source src="../assets/films/tour-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/tour-dark.webp" aria-label="Film: a checklist and a tour for the first day" aria-describedby="film-tour">
<source src="../assets/films/tour-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-tour">Film without sound: a command adds a step that waits for a click. In the app, the first item of a checklist starts a tour. It waits until the reader clicks the button New machine, and goes on in the window that opens. At the end the item is ticked off. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/machine-portal.ps1">machine-portal.ps1</a>.</figcaption>
</figure>

![A tour in the light theme: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page](../assets/tour-showcase-steps-light.png#only-light)
![A tour in the dark theme: the welcome tour of a machine portal in one picture: it greets a new reader, points at the machine that needs a restart, waits for a click on New machine, and goes on at the order form on the next page](../assets/tour-showcase-steps-dark.png#only-dark)

- With `-AutoStart`, a tour starts by itself on a reader's first visit.
- A step can wait until the reader has done it: clicked the button, chosen the value, typed the name.
- One tour can lead over several pages of the app and into a modal.
- [Hints](hints.md#hints) mark what is new, a [highlight](hints.md#highlights) shows one component from a
  script, and a [checklist](checklist.md) keeps the first steps at hand.
- Everything works with the keyboard, in light and dark, and in a window as narrow as a phone's. It is built for screen
  readers too, but [not tested with one yet](themes.md#keyboard-and-screen-readers).

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Tour
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Tour](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Tour). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#tour){ .md-button }

## How does a new colleague find their way around?

--8<-- "examples/how-does-a-new-colleague-find-their-way-around.md"

`-Element` is the `-Id` of the component a step points at. A step without it stands in the middle of the
page. To start the tour on a reader's first visit, add `-AutoStart`:
[Start and remember](events.md#start).

## Which of the four do I need?

| You want to | Use |
| --- | --- |
| show a new reader where things are | [`New-UDTour`](steps.md) |
| teach a form or a workflow by doing it | `New-UDTour` with [action steps](steps.md#steps-the-reader-does) |
| say what is new, without interrupting | [`New-UDHintGroup`](hints.md#hints) |
| point at one component from a script, such as after an error | [`New-UDHighlight`](hints.md#highlights) |
| keep several first steps in view until they are done | [`New-UDChecklist`](checklist.md) |

A text that everyone needs every time belongs on the page itself, and a short one into a PSU
[tooltip](https://docs.devolutions.net/powershell-universal/apps/components/feedback/tooltip).

## The tour does nothing?

The browser's console (F12) names a step, hint or item that does not exist, and a tour that a hint, an item or a
step's `-Page` leads to in vain. A command with a wrong `-Id`, such as `Start-UDTour`, reaches nobody and says
nothing. So check:

- `New-UDTour` has to be on the page that is open, and `Start-UDTour` takes its `-Id`.
- `-AutoStart` starts it once, on the page of its first step. `Reset-UDTour` or a new `-Version` starts it [again](events.md#who-sees-it-again).
- The window stands in the middle of the page? The page has no component with the step's `-Element`, or it is
  hidden, such as in a closed tab. This also happens when it goes away during the step. Next then stays off
  while the step waits for its action, and `-OnCheck` still runs.

## Where to read on

| Page | What it covers |
| --- | --- |
| [Steps](steps.md) | what a step points at, action steps, checks in PowerShell, several pages, modals |
| [Hints and highlights](hints.md) | points at what is new, one component lit up from a script |
| [Checklist](checklist.md) | first steps that tick themselves off |
| [Start, remember and control](events.md) | who sees a tour when, commands, events, `Get-UDElement`, security |
| [Themes and accessibility](themes.md) | the `--psu-tour-*` properties, texts and languages, keyboard |
| [Showcase app](demo.md) | a machine portal that explains itself |
| [Commands and parameters](reference.md) | every parameter, from the help |
