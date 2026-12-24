---
title: Pictures
description: "New-UDGallery shows pictures side by side and each one in full size after a click; New-UDImageCompare lays two pictures over each other, before and after."
---

# Pictures

## Gallery

`New-UDGallery` shows the pictures of `New-UDGalleryImage` side by side.

### Which pictures do we have of each site?

--8<-- "examples/which-pictures-do-we-have-of-each-site.md"

In full size, readers page with the arrow keys or a finger, zoom into a picture larger than the screen
with the wheel or two fingers, and leave with Escape.
`-NoLightbox` switches that off, for a gallery whose `-OnClick` opens something of your own.

### Layouts

| `-Layout` | Shows | Needs sizes |
| --- | --- | --- |
| `Grid` (default) | squares, cut to fit | no |
| `Rows` | whole pictures in rows of about one height | yes |
| `Masonry` | whole pictures in columns | yes |

#### How do whole pictures stand side by side?

--8<-- "examples/how-do-whole-pictures-stand-side-by-side.md"

`Rows` and `Masonry` need the width and height of each picture. Without `-Width` and `-Height`, the browser loads all
pictures first and reads their sizes, so the gallery appears later.

For many or large pictures, give each one a small `-Thumbnail`. The full picture then loads only after a click.

### A gallery from a folder

`$folder` is a folder [published](#where-pictures-may-come-from) under `/assets`:

```powershell
$folder = 'C:\ProgramData\UniversalAutomation\Assets'
New-UDGallery -Images {
    Get-ChildItem -Path $folder -Filter *.jpg | ForEach-Object {
        New-UDGalleryImage -Image "/assets/$([uri]::EscapeDataString($_.Name))" -Alt $_.BaseName -Title $_.BaseName
    }
}
```

### Events and state

`-OnClick` gets `index`, `value` and `title` in `$EventData`. `Get-UDElement` returns `count`, `open`, and `index` and
`value` of the picture in full size.

## Before and after

`New-UDImageCompare` lays two pictures over each other. Take pictures of the same size and the same place.

### What did the weekend change in the server room?

--8<-- "examples/what-did-the-weekend-change-in-the-server-room.md"

- `-Vertical` moves the line up and down.
- `-Position` sets where it begins, in percent. `Set-UDElement -Id 'room' -Properties @{ position = 50 }` moves it later.
- `-Height` sets the height. Without it, the pictures are 16 to 9 and at most 480 pixels high, and the card is as
  wide as that asks for.

## Where pictures may come from

This holds for every command of this module.

| Address | Loaded |
| --- | --- |
| of the app's own server, such as `/assets/berlin.jpg` | always |
| a web address, such as `https://cdn.example.com/berlin.jpg` | yes; with `-AllowedUrl`, only if it is one of its entries or lies below one |
| `data:` with a picture, a film or WebVTT subtitles | always |
| `javascript:` and every other kind | never |

The reader's browser loads the picture, so its server sees the reader's address. Set `-AllowedUrl` when the addresses come
from data that others write, such as tickets. An allowed server can still redirect a picture elsewhere.
An empty `-AllowedUrl` allows the app's own server only.

In place of a picture that may not or does not load stands a sign with its description. A gallery leaves out one that may not load.
The browser's console names every address `-AllowedUrl` blocked.

The drawings and the film of the examples belong to this site. For your own files, publish a folder of the PSU server
([Published folders](https://docs.devolutions.net/powershell-universal/platform/published-folders)):

```powershell
# publishedFolders.ps1
New-PSUPublishedFolder -RequestPath '/assets' -Path 'C:\ProgramData\UniversalAutomation\Assets'
```
