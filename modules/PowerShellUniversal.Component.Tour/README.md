# PowerShellUniversal.Component.Tour

Guided tours for PowerShell Universal apps, built on [driver.js](https://driverjs.com/). A window points at one
component after another and says what it is for. It can start by itself on a reader's first visit. A step can wait until the reader has clicked the
button or typed the right value. A tour can lead over several pages and into a modal. Hints mark what is new, a
highlight shows one component from a script, and a checklist keeps the first steps at hand.

```powershell
New-UDTextbox -Id 'search' -Label 'Search'
New-UDButton -Id 'newOrder' -Text 'New order'
New-UDButton -Text 'Show me around' -OnClick { Start-UDTour -Id 'welcome' }

New-UDTour -Id 'welcome' -AutoStart -Steps {
    New-UDTourStep -Title 'Welcome' -Text 'Two places to know.'
    New-UDTourStep -Element 'search' -Title 'Search' -Text 'Finds a machine by its name.'
    New-UDTourStep -Element 'newOrder' -Title 'Order' -Instruction 'Click New order.' -AdvanceOn Click
}
```

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

**Documentation: [powershell-universal-components.eize.dev](https://powershell-universal-components.eize.dev/tour/)** -
steps, hints, checklist, events, themes and the parameter reference.

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Tour
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.Tour/<version>/`
of your PSU repository. Then use `New-UDTour` in any app. To update, see
[Update](https://powershell-universal-components.eize.dev/getting-started/#update).

## Security notes

A tour is help, not a lock: a reader can end it or skip a step. Check rights and values in the script that does the
work. `$EventData` comes from the browser. Titles and texts show as plain text. What a reader has seen is kept in
their browser. See [Security](https://powershell-universal-components.eize.dev/tour/events/#security).

## License

MIT. Includes driver.js (MIT) and PSU's universal-dashboard helper (ISC); their licence texts are in
`THIRD-PARTY-NOTICES.txt` of the built module.
