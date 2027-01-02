---
title: Barcode
hide:
  - toc
description: "New-UDBarcode - QR codes and barcodes in PSU apps: 16 types from QR code and DataMatrix to Code 128, EAN and GS1, checked before they are drawn, with your logo and colours, to save as PNG or SVG."
---

# Barcode

`New-UDBarcode` shows a QR code or a barcode: a link a phone opens, a serial number a hand scanner reads, a
label for a shelf or a parcel. It is built on [bwip-js](https://github.com/metafloor/bwip-js).

![The showcase app in the light theme: a list of devices, and beside it the label of the chosen one with a QR code and a barcode](../assets/barcode-showcase-assets-light.png#only-light)
![The showcase app in the dark theme: a list of devices, and beside it the label of the chosen one with a QR code and a barcode](../assets/barcode-showcase-assets-dark.png#only-dark)

- 16 [types](types.md): QR code, DataMatrix, Aztec, PDF417, Code 128, EAN, GS1 and more.
- A content the type cannot hold, such as an umlaut in Code 128, is refused with an error,
  before a wrong label gets printed.
- [Your colours and a logo](themes.md) in the middle of a QR code.
- Readers [save the code](use.md#save) as PNG or SVG, or make it as large as the screen.
- The code is drawn in the reader's browser. Its content goes to no other server.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Barcode
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Barcode](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#barcode){ .md-button }

## How does a phone open the page of a device?

--8<-- "examples/how-does-a-phone-open-the-page-of-a-device.md"

Without `-Type` it is a QR code. `-Label` says to a screen reader what the code is for.

## How does a hand scanner read a serial number?

--8<-- "examples/how-does-a-hand-scanner-read-a-serial-number.md"

## Which type do I need?

| You want to | Use |
| --- | --- |
| open a web address with a phone | `QRCode` |
| read a number or a short text with a hand scanner | `Code128` |
| mark a very small part | `DataMatrix` |
| name an article sold in shops | `Ean13`, `Ean8` or `UpcA` |
| say article, batch and date in one code | `Gs1DataMatrix`, `Gs1Code128` or `Gs1QRCode` |

A hand scanner that reads only bars (1D) reads no QR code, DataMatrix or Aztec. All types and what they
hold: [Types and content](types.md).

## This module does not read codes

It shows codes. A QR code with a web address opens with the camera of a phone, and most hand scanners type what
they read into a text field of your app, like a keyboard.
