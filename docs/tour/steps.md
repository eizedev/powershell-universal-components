---
description: "Steps of New-UDTour: what a step points at, action steps that wait for a click or a value, checks in PowerShell, tours over several pages, steps in modals and tabs, elements that load later."
---

# Steps

A tour is a list of `New-UDTourStep`. Each needs at least one of `-Title`, `-Text` and `-Content`.

## What a step points at

A step lights up one component and dims the rest, as here in the [showcase app](demo.md):

![The page Machines in the light theme: a step of the welcome tour points at the machine that needs a restart](../assets/tour-showcase-machines-light.png#only-light)
![The page Machines in the dark theme: a step of the welcome tour points at the machine that needs a restart](../assets/tour-showcase-machines-dark.png#only-dark)

`-Element` takes the `-Id` of a PSU component, or a CSS selector such as `.MuiAppBar-root` for something
without an id.

- `New-UDDynamic` has no element of its own. Name a component inside it.
- In a table, give the cell a component with an id: `New-UDTableColumn -Render { New-UDChip -Id "state-$($EventData.Name)" ... }`.
- For a text box or a list, the light takes in the whole field with its label.
- A table's search box and buttons are not part of `New-UDTable -Id`. Put the table into a
  `New-UDElement -Tag div -Id` and name that.

`-Side` and `-Align` say where the window stands. It moves when there is no room. The page scrolls to the
element: `-ScrollTo` says where it comes to rest, and `-SmoothScroll` lets it glide there. `-Focus Element` puts the
cursor into the element instead of into the window. With `-NoAnimation`, the light and the window change without motion.

An element may load later. The tour waits ten seconds for it, or as long as `-WaitForElement` says. After
that the window shows in the middle of the page with Next, asks for no action, and `-OnCheck` does not run.
`-WhenMissing Skip` leaves the step out instead, and `Previous` or `PreviousAction` leads back to the step before or to
the one whose action opens the element.

## Steps the reader does

--8<-- "examples/how-does-someone-learn-a-form-by-using-it.md"

`-Instruction` says what to do, and Next waits until it is done. `-AdvanceOn` says what counts:

| `-AdvanceOn` | Goes on when the reader |
| --- | --- |
| `Click`, `DoubleClick`, `RightClick` | clicks the element |
| `Change` | leaves a changed text box, or chooses in a list, a radio group, a date picker (not `-Variant static`), a checkbox or a switch |
| `Input` | types, with every key |
| `KeyPress` | presses a key that types or moves; `-Key Enter` names one |
| `Focus`, `Leave` | goes into the field or leaves it |
| `Submit` | sends the form |

- `-ExpectedValue` takes the values that are right. A list or a radio group has the text it shows or its
  value, a switch `true` or `false`. Upper and lower case do not matter. Point the step at the field: of a form,
  the first field counts.
- Next is free, and the instruction gone, when the element of a `Change` or `Input` step holds the right value already,
  or when the reader did the step and went back to it, with a value that is still right. Without the button Next, the step still waits for the action.
- Without `-Instruction`, the reader may go on without the action. A `Change` or `Input` step with an expected value
  still holds them until the value is right, unless they cannot change it,
  such as in a disabled field or with `-Interaction None`.
- `-Strict` blocks the other mouse clicks on the element, such as a left click in a step that waits for a right click.
  It works only when `-AdvanceOn` names nothing but `Click`, `DoubleClick` or `RightClick`.
- `-ExpectedPattern` takes a regular expression that JavaScript can read too, so no `(?i)`, no `\A` and no `\1`.
  There, `\w` takes no umlauts or accents: name them, as in `[\wäöüß]`.
- `-Feedback` is what the window says to a wrong value, or in a step with `-Instruction` to a click somewhere else.
- `-AdvanceDelay` shows for a moment that the step is done before the tour goes on.
- The rest of the page takes no clicks. `-AllowElement` names more components the reader may use, and
  `-Interaction Page` opens the whole page.

## Buttons

```powershell
New-UDTour -Id 'short' -Buttons Next -OverlayClick Next -HideProgress -Steps {
    New-UDTourStep -Element 'search' -Title 'Search' -Text 'Type a name.' -NextText 'Got it'
    New-UDTourStep -Element 'export' -Title 'Export' -Text 'Saves the list.' -DoneText 'To work'
}
```

- `-Buttons` names the buttons to show, for the tour or for one step, and `-DisabledButtons` those of a step that do nothing.
  With `-Buttons @()`, a step needs `-AdvanceOn`, `Step-UDTour` or `-OverlayClick Next`.
- `-NextText`, `-PreviousText` and `-DoneText` word the buttons of one step. For the whole tour, use `-Labels`.
- `-OverlayClick` says what a click on the dimmed page does: nothing, `Next` or `Close`.

## Checks in PowerShell

`-OnCheck` runs on the server when the reader goes on. Return `$false` or a text, and the reader stays on
the step. The text shows in the window, as in the showcase app:

![The page Order in the light theme: the tour points at the field Name of an order form and says that srv-web01 is taken](../assets/tour-showcase-order-light.png#only-light)
![The page Order in the dark theme: the tour points at the field Name of an order form and says that srv-web01 is taken](../assets/tour-showcase-order-dark.png#only-dark)

A check for a taken name:

```powershell
New-UDTourStep -Element 'name' -Title 'Name' -OnCheck {
    if (Get-Machine -Name $EventData.value) { "$($EventData.value) is taken. Please type another name." }
}
```

`$EventData.value` is what the element holds. When the script throws, the reader stays, and the window says
that it could not be checked. PSU also shows the reader the text of the error. It can name a server or an
account, so catch the error and return a text of your own. The reader also stays when PSU no longer runs the
scripts of the page, such as after a sign-in that ended.

An action whose end only your script knows goes on with `Step-UDTour`. `-From` names the step, so a second
click does not skip one:

```powershell
New-UDTourStep -Name 'send' -Element 'send' -Title 'Send it' -Instruction 'Click Order.'
New-UDButton -Id 'send' -Text 'Order' -OnClick {
    if (Send-Order) { Step-UDTour -Id 'firstOrder' -From 'send' }
    else { Show-UDTourMessage -Id 'firstOrder' -Text 'The order did not go through. Please try again.' }
}
```

## Several pages

`-Page` names the page of the app a step is on, such as `/orders`, without the app's own address. The tour
opens the page and goes on there.

The tour has to be on each of these pages. Put `New-UDTour` into a script that every page runs, or into the
app's header. The [showcase app](demo.md) does the first:

```powershell
New-UDPage -Name 'Orders' -Url '/orders' -Content {
    . $guide    # the file with New-UDTour
    # ...
}
```

When a click on the element opens the next page itself, the tour follows it. A reader who goes to another
page on their own ends the tour. It does not count as seen then, and `-OnClose` has the reason `page`.

The next page has ten seconds to bring its `New-UDTour`. After that the tour ends in the same way, and the browser's
console says so.

## Modals and tabs

`-OnEnter` runs before a step shows, and can open what the step points at. In the showcase app, a tour leads into a modal:

![The page Building blocks in the light theme: a tour has opened a modal and points at the field Reason in it](../assets/tour-showcase-modal-light.png#only-light)
![The page Building blocks in the dark theme: a tour has opened a modal and points at the field Reason in it](../assets/tour-showcase-modal-dark.png#only-dark)

In your app, such a tour looks like this:

```powershell
New-UDTour -Id 'restart' -Steps {
    New-UDTourStep -Element 'restartButton' -Title 'Restart' -Text 'It asks for a reason.'
    New-UDTourStep -Element 'reason' -Title 'Reason' -Text 'One line is enough.' -OnEnter {
        Show-UDModal -Content { New-UDTextbox -Id 'reason' -Label 'Reason' }
    }
} -OnFinish { Hide-UDModal } -OnClose { Hide-UDModal }
```

When the reader goes back, `-OnEnter` of the earlier step runs again.

## PSU components in a window

`-Content` puts PSU components below the text, such as a picture, a link or a chip. Texts are plain text:
a line break stays, and HTML shows as it is written.

In the showcase app, a highlight has a link below its text:

![The page Building blocks in the light theme: a highlight at the state of a machine says why it needs a restart, with a link to the documentation below the text](../assets/tour-showcase-highlight-light.png#only-light)
![The page Building blocks in the dark theme: a highlight at the state of a machine says why it needs a restart, with a link to the documentation below the text](../assets/tour-showcase-highlight-dark.png#only-dark)

Next: [Hints and highlights](hints.md), [Start, remember and control](events.md).
