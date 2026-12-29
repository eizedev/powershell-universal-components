---
description: "The 16 types of New-UDBarcode: what each one holds, how much, which characters are refused and why, GS1 application identifiers, and check digits."
---

# Types and content

![The showcase app in the light theme: all 16 types with a sentence on what each is for](../assets/barcode-showcase-types-light.png#only-light)
![The showcase app in the dark theme: all 16 types with a sentence on what each is for](../assets/barcode-showcase-types-dark.png#only-dark)

## Square codes

They need a camera or a 2D scanner. All but Micro QR hold any text, also `ü`, `€` and `東京`.

| `-Type` | For | Holds at most |
| --- | --- | --- |
| `QRCode` | links, and everything a phone reads | 5596 digits or 1950 characters, more with `-ErrorCorrection Low` |
| `MicroQRCode` | very little text on very little room; few phones read it | 35 digits or 14 characters, only ASCII |
| `DataMatrix` | small parts, electronics | 3116 digits or 900 characters |
| `Aztec` | tickets | 3800 digits or 1700 characters |
| `Pdf417` | shipping papers and identity cards | 2000 digits or 650 characters |

A character beyond ASCII counts as two to four, plus four once for the code. Some contents would fit a little
longer; the limits are those that hold for every mix of letters, digits and signs. A phone reads a short content
far more easily than a full one: put a link into the code, not the document.

--8<-- "examples/what-goes-on-a-small-part.md"

## Barcodes

| `-Type` | For | Takes |
| --- | --- | --- |
| `Code128` | serial, order and inventory numbers | ASCII characters, at most 500 |
| `Code39` | older scanners and labels | `A-Z`, `0-9`, space and `- . $ / + %` |
| `Codabar` | libraries and laboratories | digits and `- $ : / . +`, between a start and a stop letter `A` to `D` |
| `Ean13`, `Ean8`, `UpcA` | articles in shops | 13, 8 or 12 digits |
| `Interleaved2of5` | cartons and warehouses | an even number of digits |
| `Itf14` | cartons of articles | 14 digits |

The longer a barcode gets, the harder it is to read. About 20 characters fit a label. In a place that is too narrow the
barcode shrinks: on a monitor its thin bars then run together. Give it room, or let readers use the full screen.

### Why does a scanner read another character in Code 39?

Code 39 has two ways of reading. In the extended one (full ASCII), one of the signs `$ % / +` and the letter behind it
stand for one other character: `+V` is a small `v`, and `$M` is the Enter key. Many scanners and apps read this way.
`New-UDBarcode` draws `+V` as it stands there, without a warning. Use `Code39` with such a content only when your
scanners have this setting switched off. Else use `Code128`, which has one way of reading.

### Which article is it?

--8<-- "examples/which-article-is-it.md"

The last digit of `Ean13`, `Ean8`, `UpcA` and `Itf14` is a check digit. Give it, and it is checked. Leave it
out, and it is worked out.

## GS1

`Gs1Code128`, `Gs1DataMatrix` and `Gs1QRCode` hold facts for trade, each behind its
[application identifier](https://ref.gs1.org/ai/) in brackets.

### What is in the parcel, and until when is it good?

--8<-- "examples/what-is-in-the-parcel-and-until-when-is-it-good.md"

The module checks the identifiers, the form of each value, dates, check digits, and what may not stand together.
In `Gs1DataMatrix` and `Gs1QRCode` it also asks for what an identifier needs beside it: a batch `(10)` needs an
article such as `(01)`. A value cannot hold an opening bracket. The rules of coupons, `(8110)` and `(8112)`, are
checked in the browser only. Then the reader sees "This code cannot be shown." and the browser's console the reason.

## Why is my content refused?

A code with the wrong content looks like any other, and nobody sees it until it is scanned. So `New-UDBarcode`
throws an error that says what the type takes:

```text
New-UDBarcode: Code 128 takes only ASCII characters, such as letters without accents, 0-9 and punctuation.
Use QRCode or DataMatrix for other characters. -Value: "Müller"
```

These would be drawn without an error, but read as another text:

- `Code128` and `MicroQRCode` with a character beyond ASCII, such as `ü` or `€`
- `Interleaved2of5` with an odd number of digits: it would get a leading `0`
- `Gs1QRCode` with a `%`

To show the error to a reader, catch it: [content from readers](use.md#content-from-readers).

## A type is missing

bwip-js draws more than 100 types. This module has the common ones, which keeps its script small. Another `-Type` gives an
error with the list. [library.json](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Barcode/library.json)
lists the ones that can follow. Need one? [Open an issue](https://github.com/eizedev/powershell-universal-components/issues/new/choose).
