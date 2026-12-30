---
description: "The look of New-UDBarcode: logo, colours, size, the --psu-barcode-* CSS custom properties for all codes or one, light and dark, keyboard and screen readers."
---

# Logo, colours and size

## How does the code fit our brand?

--8<-- "examples/how-does-the-code-fit-our-brand.md"

- **Logo:** `-Logo` takes an address of the app's own server, a `data:` address, or one that `-AllowedUrl` names. From elsewhere
  the code shows no logo, and the browser's console says why. It covers at most a quarter of the code's
  side. Only `QRCode` and `Gs1QRCode` have one.
- **Colours:** keep the code dark and the field light. Many scanners do not read a light code on a dark field, or
  colours that are close to each other. Red bars are invisible to a scanner with red light.
- Before you print many, try the code with the phones and scanners that will read it.

## Why is the code white in the dark theme?

The frame and the buttons follow the app's light and dark switch. The code itself stays black on white, because
scanners read that best. `-Color` and `-BackgroundColor` change it.

## Size

The code is as wide as its content needs: 2 pixels per bar, 6 per square. In a narrower place it shrinks. Set
another size with `-Width` or `-Height`: the code keeps its proportions. A code that shrinks a lot gets hard to read;
shorten the content or give it more room.

`-NoCard` leaves out the frame, such as in a card of the app. `-NoText` leaves out the text below a barcode.

## How do I give one code its own look?

--8<-- "examples/how-do-i-give-one-code-its-own-look.md"

With `-ClassName`, several codes share a look. This goes into the app's stylesheet:

```css
.shelf-label {
    --psu-barcode-bar: 3px;
    --psu-barcode-field: #fffbe6;
}
```

To set every code of an app, put the properties on `:root`. For each value, the first one set wins: a parameter such as `-Color`, the
`--psu-barcode-*` property, the shared [`--psu-chart-*`](../echarts/themes.md#css-custom-properties) property where there is one, the module's default.

| Property | Used for |
| --- | --- |
| `--psu-barcode-ink`, `--psu-barcode-field` | the code, and the field behind it (`-Color`, `-BackgroundColor`) |
| `--psu-barcode-bar`, `--psu-barcode-square` | the width of the narrowest bar, and of a square |
| `--psu-barcode-background`, `--psu-barcode-border` | the frame; its line falls back to `--psu-chart-grid` |
| `--psu-barcode-text` (falls back to `--psu-chart-text`), `--psu-barcode-muted` (`--psu-chart-muted`) | messages and the menu; the buttons |
| `--psu-barcode-accent` (falls back to `--psu-chart-accent`), `--psu-barcode-focus-width` | the ring around what has the focus |
| `--psu-barcode-hover`, `--psu-barcode-shadow` | a button under the pointer; the menu's shadow |
| `--psu-barcode-font-family`, `--psu-barcode-font-size` (falls back to `--psu-chart-font-size`), `--psu-barcode-font-size-small`, `--psu-barcode-weight-strong`, `--psu-barcode-line-height` | the texts of the menu and messages |
| `--psu-barcode-radius`, `--psu-barcode-radius-small`, `--psu-barcode-line-width` | corners and lines |
| `--psu-barcode-space-1`, `--psu-barcode-space-2`, `--psu-barcode-space-4` | the spacing scale (4, 8 and 16 px) |
| `--psu-barcode-control-height`, `--psu-barcode-icon-size` | the buttons |
| `--psu-barcode-touch-size` | the least size of the buttons on a touch screen |
| `--psu-barcode-layer`, `--psu-barcode-enlarged-layer` | the layer of the menu, and of a code that fills the browser window |

These properties are the stable contract ([Versioning](../versioning.md)).

## Keyboard and screen readers

A screen reader hears the code as a picture with the text of `-Label`, or its type and content without one. A label such as "Opens
ticket 1042" helps more than a long address. The buttons work with the keyboard. Show the content or a link beside a QR code too: readers on
a phone cannot scan their own screen.
