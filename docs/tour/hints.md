---
description: "New-UDHintGroup and New-UDHighlight: points at components that are new or easy to miss, which stay away once read, and one component lit up from a script."
---

# Hints and highlights

## Hints

A hint is a small point at a component. It opens a window on a click and never covers the page by itself. In the
[showcase app](demo.md), two of them wait at the buttons above the list:

![The page Machines in the light theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-light.png#only-light)
![The page Machines in the dark theme: a hint at the button Export says what is new, the checklist shows the first of three steps as done](../assets/tour-showcase-checklist-dark.png#only-dark)

### What is new on this page?

--8<-- "examples/what-is-new-on-this-page.md"

- The button **Got it** takes the hint away for good. The close button, Escape or a click beside the window keeps
  the point.
- A hint shows as soon as its component is on the page, also when that loads later.
- `-BeaconSide`, `-BeaconAlign`, `-OffsetX` and `-OffsetY` place the point.
- `-Tour` starts a [tour](steps.md) with the button, and `-ButtonText` says so. Without this tour on the page, the hint
  stays.
- `-Version` at a hint shows this one again after a change, `-Version` at the group shows all of them.
- `-Overlay` dims the page while a window is open.
- `-NoButton` leaves out **Got it**: the hint stays until a script dismisses it. `-Hidden` at the group shows no point
  before `Set-UDHintGroup -Show`.

From a script:

```powershell
Set-UDHintGroup -Id 'news' -Open 'export'      # opens the window of one hint
Set-UDHintGroup -Id 'news' -Dismiss 'export'   # as if the reader had clicked Got it
Set-UDHintGroup -Id 'news' -Restore            # brings all of them back; -Name brings one
Set-UDHintGroup -Id 'news' -Hide               # and -Show
```

A hint's name is its `-Name`, or its `-Element` without one.

## Highlights

A highlight lights up one component when a script asks for it.

### Which field is it about?

--8<-- "examples/which-field-is-it-about.md"

`Show-UDHighlight` can name another `-Element`, `-Title` and `-Text` each time, so one `New-UDHighlight`
serves a whole page:

```powershell
New-UDHighlight -Id 'look'
New-UDButton -Text 'What needs me?' -OnClick {
    $machine = Get-Machine | Where-Object RestartNeeded | Select-Object -First 1
    if ($machine) { Show-UDHighlight -Id 'look' -Element "state-$($machine.Name)" -Text "$($machine.Name) needs a restart." }
}
```

The [showcase app](demo.md) points at the machine that needs a restart, with a title and a link in the window:

![The page Machines in the light theme: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text](../assets/tour-showcase-attention-light.png#only-light)
![The page Machines in the dark theme: a highlight in the list of machines says why srv-web02 needs a restart, with a link to the documentation below the text](../assets/tour-showcase-attention-dark.png#only-dark)

A highlight without other parameters ends with a click on the page, Escape, the close button or `Hide-UDHighlight`. `-HideAfter 5000` ends it
after five seconds. A highlight and a tour also [end each other](events.md#start).

Without a title and text, it only lights the component. It waits ten seconds for a component that loads later, or as long as `-WaitForElement` says, and the page stays usable meanwhile.

Next: [Checklist](checklist.md).
