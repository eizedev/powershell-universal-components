---
description: "Work with New-UDBarcode: save and print codes, choose the language of the buttons, change the content from a script, react to a click, check what readers type, and pass options to bwip-js."
---

# Work with codes

## Save

Below each code stand two quiet buttons. The first saves the code as PNG, at least 1200 pixels wide, or as SVG,
which stays sharp at every size. The second shows it on the full screen,
as large as the screen allows. Safari on an iPhone has no full screen for a part of a page: there the code fills the browser window.

![A QR code in the light theme with its menu open: PNG for documents and labels, SVG for print](../assets/barcode-save-light.png#only-light)
![A QR code in the dark theme with its menu open: PNG for documents and labels, SVG for print](../assets/barcode-save-dark.png#only-dark)

| Parameter | Effect |
| --- | --- |
| `-Export Svg` | only this format; the default is `Png, Svg` |
| `-ExportFileName 'asset-4711'` | the name of the file, instead of `barcode` |
| `-NoExport`, `-NoFullscreen` | without the button |

The file has the colours and the logo of the code. A logo from another server gets into it only when that server allows it
(CORS). Else the reader sees that the picture could not be saved.

## Language of the buttons

The buttons and messages below a code are in English or German, after the reader's browser; every other language shows
English. `-Locale` sets one language for all readers. `-Labels` replaces the texts you name, and the others stay:

```powershell
New-UDBarcode 'https://example.com' -Locale de-DE
New-UDBarcode 'https://example.com' -Labels @{ export = 'Enregistrer'; fullScreen = 'Agrandir' }
```

For a language of your own, name all seven: `export`, `exportPng`, `exportSvg`, `fullScreen`, `exitFullScreen`, `failed`
and `exportFailed`. Other names have no effect.

## Change the content

`Set-UDBarcode` gives a code on the page another content, such as after a click in a table:

```powershell
New-UDBarcode 'SRV-WEB01' -Type Code128 -Id 'label'
New-UDButton -Text 'Next' -OnClick { Set-UDBarcode -Id 'label' -Type Code128 -Value 'SRV-WEB02' }
```

Name the type again: the new content is checked for it, and another type changes the code. A QR code keeps its error
correction, and the content has to fit the highest one: about 1050 characters, more for digits only. For a longer content, give the
`-ErrorCorrection` of `New-UDBarcode` again. A code with a logo always keeps the highest.

A code with its own `-ExportFileName` or `-Label` keeps them, so name them again when they belong to the content:

```powershell
Set-UDBarcode -Id 'asset' -Type QRCode -Value 'https://example.com/assets/4712' -ExportFileName 'asset-4712'
```

`Get-UDElement` returns `id`, `type` and `value`.

## What happens on a click?

--8<-- "examples/what-happens-on-a-click.md"

## Content from readers

A content that does not fit throws an error. In a form, catch it and say so:

```powershell
New-UDTextbox -Id 'serial' -Label 'Serial number'
New-UDButton -Text 'Show the label' -OnClick {
    try { Set-UDBarcode -Id 'label' -Type Code128 -Value (Get-UDElement -Id 'serial').value }
    catch { Show-UDToast -Message $_.Exception.Message -MessageColor 'red' }
}
```

### Security

- Whoever sees a code can read it. Put no password, key or personal data into a code that others must not have.
- A code can lead anywhere. Before you show one from a reader's text to others, check the address in your script.
- Most hand scanners type what they read. A control character in a reader's text can press Enter on the computer of whoever
  scans it: refuse it, such as with `if ($text -match '\p{Cc}') { ... }`. In a Code 39 a sign and a letter can stand for one,
  such as `$M`: refuse it with `if ($text -match '[$%/+][A-Z]') { ... }`.
- The error for a content that does not fit quotes its beginning, and so can end up in PSU's log.
- In a GS1 content, a reader's text such as `A(21)X` adds a value of its own: refuse brackets in it.
- `$EventData` comes from the browser: treat it like user input.
- The logo loads only from the app's own server, and from what `-AllowedUrl` names.

## Options of bwip-js

### How do I set height and margin of the bars?

--8<-- "examples/how-do-i-set-height-and-margin-of-the-bars.md"

`-Options` takes the [options of the type](https://github.com/bwipp/postscriptbarcode/wiki/Options-Reference) and
hands them on unchanged. An option that a parameter of the module sets, such as `text` or `barcolor`, is refused with an
error that names the parameter. So are options that change what a scanner reads, such as `parse` or `includecheck`.
bwip-js refuses an option with a wrong value in the browser: the reader sees "This code cannot be shown.", and
the browser's console (F12) says why.
