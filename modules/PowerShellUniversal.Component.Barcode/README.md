# PowerShellUniversal.Component.Barcode

Shows QR codes and barcodes in PowerShell Universal apps: a link to a ticket, a label for a device, an article
number for a hand scanner.

```powershell
New-UDBarcode 'https://example.com/assets/4711'
New-UDBarcode -Type Code128 -Value 'INV-0042'
```

- 16 types: QR and Micro QR, DataMatrix, Aztec, PDF417, Code 128, Code 39, Codabar, EAN-13, EAN-8, UPC-A,
  Interleaved 2 of 5, ITF-14, and GS1 as Code 128, DataMatrix and QR code
- a content the type cannot hold is refused with an error, before a wrong code is printed
- your colours, and a logo in a QR code
- readers can save the code as PNG or SVG, or make it as large as the screen

`Set-UDBarcode` gives a code on the page another content, such as after a click in a table.

All parameters and examples: [the documentation](https://powershell-universal-components.eize.dev/barcode/).

Supported and tested versions: [Compatibility](https://powershell-universal-components.eize.dev/compatibility/).

## Install

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Barcode
```

Without the Gallery, copy the built module folder into `Modules/PowerShellUniversal.Component.Barcode/<version>/`
of your PSU repository. The module
[PowerShellUniversal.Component.Barcode.Demo](https://powershell-universal-components.eize.dev/barcode/demo/)
is a showcase app in one line (`New-UDBarcodeShowcase`).

## Security notes

The code is drawn in the reader's browser, and its content goes to no other server. Whoever sees a code can read
it: put no password or key into one that others must not have. `$EventData` comes from the browser: treat it like
user input.

## License

MIT. `THIRD-PARTY-NOTICES.txt` of the built module names the packages it includes.
