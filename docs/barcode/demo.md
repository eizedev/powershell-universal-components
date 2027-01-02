---
title: Barcode showcase app
description: "PowerShellUniversal.Component.Barcode.Demo - the showcase app of the barcode module: device labels, warehouse codes, all 16 types and a page to try your own content."
---

# Barcode showcase app

`PowerShellUniversal.Component.Barcode.Demo` is the showcase app of the [barcode module](index.md) as a module.
Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Barcode.Demo   # installs the barcode module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Barcode.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Barcode.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDBarcodeShowcase
```

All data is invented. The app needs no files and no network.

## Which label belongs to this device?

**Devices** has a table of devices. **Label** in a row shows its QR code with a logo, and its serial number as a barcode
(see the [overview](index.md)).

## What does a parcel carry?

**Warehouse** shows the codes of one delivery: the pallet, the carton, the article and the batch with its expiry date.

![The page Warehouse in the light theme: four codes of a delivery, from the pallet to the single article](../assets/barcode-showcase-warehouse-light.png#only-light)
![The page Warehouse in the dark theme: four codes of a delivery, from the pallet to the single article](../assets/barcode-showcase-warehouse-dark.png#only-dark)

## Which types are there?

**All types** shows each of the 16 types with what it is for (see [Types](types.md)).

## Does my content fit?

**Try it** takes a type and a content of your own, and says what is wrong when it does not fit.

![The page Try it in the light theme: Code 128 refuses a text with an umlaut and says which type takes it](../assets/barcode-showcase-refused-light.png#only-light)
![The page Try it in the dark theme: Code 128 refuses a text with an umlaut and says which type takes it](../assets/barcode-showcase-refused-dark.png#only-dark)
