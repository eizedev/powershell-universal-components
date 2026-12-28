# PowerShellUniversal.Component.Sample

ONE_SENTENCE

```powershell
New-UDSample -Data (Get-Process | Select-Object -First 5 Name, CPU)
```

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Sample
```

## Security notes

Every entry goes to the browser: leave out what readers must not see. `$EventData` comes from the browser:
treat it like user input.

## License

MIT. `THIRD-PARTY-NOTICES.txt` of the built module names the packages it includes.
