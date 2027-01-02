# PowerShellUniversal.Component.CommandPalette

One search for a whole PowerShell Universal app: Ctrl+K opens pages, runs actions, and searches servers, people or
tickets on the server, in several systems at once.

```powershell
New-UDApp -Title 'Portal' -Pages $pages -HeaderContent {
    New-UDCommandPalette -Id 'palette' -Pages $pages -Items {
        New-UDCommandItem -Text 'Restart the service' -ConfirmText 'Restart it now?' -OnClick { Restart-Service -Name 'Spooler' }
    } -Sources @(
        New-UDCommandSource -Name 'Services' -Prefix 'svc' -OnSearch {
            Get-Service -Name "*$([WildcardPattern]::Escape($EventData.Search))*" | Select-Object -First $EventData.PageSize | ForEach-Object {
                New-UDCommandItem -Text $_.Name -Details ([ordered]@{ Status = "$($_.Status)"; Start = "$($_.StartType)" })
            }
        }
    )
}
```

- the app's pages with their roles, and actions that ask first where you want that
- each source is searched on its own: a slow system does not hold up the others
- details beside the list, and a hit's own actions
- limits that keep PSU free for the other apps, and time limits for web requests
- what a reader used last stands first, and `?` opens a help
- works with the keyboard alone, in light and dark, and on a phone; English and German texts are built in

All parameters and examples: [the documentation](https://powershell-universal-components.eize.dev/commandpalette/).

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.CommandPalette/<version>/`
of your PSU repository. The module
[PowerShellUniversal.Component.CommandPalette.Demo](https://powershell-universal-components.eize.dev/commandpalette/demo/)
is a showcase app in one line (`New-UDCommandPaletteShowcase`).

## Security notes

`-Role` keeps an entry from readers without that role, and PSU checks it again before the script runs. What a search
returns goes to the reader's browser: return only what this reader may see. `$EventData` comes from the browser: treat it
like user input. [More on this](https://powershell-universal-components.eize.dev/commandpalette/search/#security).

## License

MIT. `THIRD-PARTY-NOTICES.txt` of the built module names the packages it includes.
