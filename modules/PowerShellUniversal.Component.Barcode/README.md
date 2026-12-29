# PowerShellUniversal.Component.Barcode

QR codes and barcodes for PowerShell Universal apps.

```powershell
New-UDBarcode -Data (Get-Process | Select-Object -First 5 Name, CPU)
```

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Barcode
```

## Security notes

Every entry goes to the browser: leave out what readers must not see. `$EventData` comes from the browser:
treat it like user input.

## License

MIT. `THIRD-PARTY-NOTICES.txt` of the built module names the packages it includes.
