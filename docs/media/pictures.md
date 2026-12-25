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

### What the full size offers

![A gallery picture in full size in the light theme: a drawing of Hamburg with its title and text, buttons for full screen and zoom, arrows, and small pictures of the others below](../assets/media-full-size-light.png#only-light)
![A gallery picture in full size in the dark theme: a drawing of Hamburg with its title and text, buttons for full screen and zoom, arrows, and small pictures of the others below](../assets/media-full-size-dark.png#only-dark)

`-Tools` names the buttons and parts around a picture in full size. Without it, the first four are there:

| Tool | Does |
| --- | --- |
| `Zoom` | zooms in and out |
| `FullScreen` | fills the whole screen, where the browser allows it |
| `Counter` | says which picture of how many it is |
| `Thumbnails` | shows all pictures as a row of small ones |
| `Slideshow` | shows the next picture every five seconds, or after `-Interval` seconds |
| `Download` | saves the picture as it is; another server has to permit that ([CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)), else a message says that it could not be saved. An SVG file can hold script, which runs when the reader opens the saved file: offer it only for pictures you trust |
| `Rotate` | turns the picture to the left and right |
| `Captions` | hides and shows the title and text |

```powershell
New-UDGallery -Images $pictures -Loop -Interval 5 -Tools Zoom, FullScreen, Slideshow, Download
```

With `-Loop`, the first picture follows the last one.

### Layouts

| `-Layout` | Shows | Needs sizes |
| --- | --- | --- |
| `Grid` (default) | squares, cut to fit | no |
| `Rows` | whole pictures in rows of about one height | yes |
| `Columns` | whole pictures in columns of one height | yes |
| `Masonry` | whole pictures in columns, each as high as it gets | yes |

#### How do whole pictures stand side by side?

--8<-- "examples/how-do-whole-pictures-stand-side-by-side.md"

`Rows`, `Columns` and `Masonry` need the width and height of each picture. Without `-Width` and `-Height`, the browser loads all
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

![Before and after in the light theme: three racks with tangled cables on the left of a line, tidy ones on the right, and a handle to move the line](../assets/media-compare-light.png#only-light)
![Before and after in the dark theme: three racks with tangled cables on the left of a line, tidy ones on the right, and a handle to move the line](../assets/media-compare-dark.png#only-dark)

- `-Vertical` moves the line up and down.
- `-MoveOnHover` lets the line follow the mouse without a click.
- `-HandleOnly` lets only its grip move it, not a click beside it. On a touch screen that is always so: a finger beside it scrolls the page.
  It does not go together with `-MoveOnHover`.
- `-KeyboardStep` sets how far an arrow key moves it, in percent.
- `-Position` sets where it begins, in percent. `Set-UDElement -Id 'room' -Properties @{ position = 50 }` moves it later.
- `-Height` sets the height. Without it, the pictures are 16 to 9 and at most 480 pixels high, and the card is as
  wide as that asks for. With [`-FullWidth`](index.md#what-all-commands-share), they fill the width and are cut to that height.

## Where pictures may come from

This holds for every command of this module.

| Address | Loaded |
| --- | --- |
| of the app's own server, such as `/assets/berlin.jpg` | always |
| a web address, such as `https://cdn.example.com/berlin.jpg` | yes; with `-AllowedUrl`, only if it is one of its entries or lies below one |
| `data:` with a picture or WebVTT subtitles | always |
| `data:` with a film | yes; never with `-AllowedUrl`, as a film can name other servers |
| `javascript:` and every other kind | never |

The reader's browser loads the file, so its server sees the reader's address and usually the name of the app's server.
Set `-AllowedUrl` when the addresses come from data that others write, such as tickets. An empty one allows the app's own
server only. Two things it cannot limit:

- **An allowed server**, and the app's own, can redirect to another one or serve a film that names others.
- **The app's own server** always gets the request as the signed-in reader. Check such addresses in your script when an
  endpoint of yours changes something on a GET request.

In place of a picture that may not or does not load stands a sign with its description. A gallery leaves out one that may not load.
The browser's console names every address `-AllowedUrl` blocked.

The drawings and the film of the examples belong to this site. For your own files, publish a folder of the PSU server
([Published folders](https://docs.devolutions.net/powershell-universal/platform/published-folders)):

```powershell
# publishedFolders.ps1
New-PSUPublishedFolder -RequestPath '/assets' -Path 'C:\ProgramData\UniversalAutomation\Assets'
```

`-Authentication` and `-Role` say who may read the folder.
