---
title: Media
hide:
  - toc
description: "Carousels, key figures that roll to their value, picture galleries, before-and-after comparisons and videos for PSU apps, each one command, in the app's light and dark theme."
---

# Media

The media module shows pictures, films and key figures in PSU apps. Each component is one command. It looks finished
without a card or a style around it, fits narrow windows and follows the app's light and dark theme.

| Command | What readers get |
| --- | --- |
| [`New-UDNumber`](numbers.md) | a key figure that rolls to its value, with its change |
| [`New-UDCarousel`](carousel.md) | slides of pictures or PSU components, in five types |
| [`New-UDGallery`](pictures.md#gallery) | pictures side by side, each in full size after a click |
| [`New-UDImageCompare`](pictures.md#before-and-after) | two pictures with a line to move between them |
| [`New-UDVideo`](video.md) | a video file with subtitles in a player |

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/media-light.webp" aria-label="Film: the move of a server room in pictures" aria-describedby="film-media">
<source src="../assets/films/media-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/media-dark.webp" aria-label="Film: the move of a server room in pictures" aria-describedby="film-media">
<source src="../assets/films/media-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-media">Film without sound: one command makes a carousel. The reader pages through the sites, and the key figures below roll to the values of the chosen one. A line dragged across the racks shows them before and after. A picture opens in full size and is enlarged. Then a slideshow starts. A video plays, with subtitles in another language and at a higher speed. At its end the number of views goes up. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/server-rooms.ps1">server-rooms.ps1</a>.</figcaption>
</figure>

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Media
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.Media](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#media){ .md-button }

![Media in the light theme: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures](../assets/media-showcase-start-light.png#only-light)
![Media in the dark theme: a start page with a carousel from edge to edge, and below it three key figures and three cards with pictures](../assets/media-showcase-start-dark.png#only-dark)

## How are the servers doing today?

--8<-- "examples/how-are-the-servers-doing-today.md"

## What all commands share

- **The card.** Every component stands on PSU's own
  [`New-UDPaper`](https://docs.devolutions.net/powershell-universal/apps/components/surfaces/paper), as PSU's tables
  do. Inside a card of your app, `-NoCard` leaves it out.
- **The full width.** `-FullWidth` lets a carousel, a gallery, a comparison or a video reach from edge to edge of the page.
  Put it directly on the page, not into a card, a column or a tab. [A start page](carousel.md#a-start-page) shows one.
- **Addresses.** A picture or film can come from a published folder of the app, such as `/assets/berlin.jpg`, or from a
  web address. Script addresses are never loaded. `-AllowedUrl` limits the servers:
  [Where pictures may come from](pictures.md#where-pictures-may-come-from).
- **Events.** `-OnClick` and the others run a script in PowerShell with `$EventData`. `Get-UDElement` reads the state.
  `Set-UDElement -Properties` sets `index` of a carousel, `position` of a comparison and the [figures and texts](numbers.md#a-value-that-stays-current) of a number.
- **Errors.** Wrong parts, labels or captions stop a command with a fixed error id: `UDMedia.Parts` for `-Slides` and `-Images`,
  `UDMedia.Labels` for `-Labels`, `UDMedia.Captions` for `-Captions`. A carousel's `-Interval` without `-AutoPlay` is an error (`UDMedia.Parameters`),
  and so is `-Tools` with `-NoLightbox` (`AmbiguousParameterSet`, from PowerShell). The help of a parameter says "Only with" or "Not together with".
  A switch of a parameter set counts as given even as `-NoLightbox:$false`: leave it out instead.
- **Language.** The controls are in English or German, after the browser or `-Locale`. Set it when your own texts are in one language. `-Labels` of the carousel, the gallery
  and the comparison replaces their texts, and of the video only the text in the place of a film that does not load.
- **Less motion.** For readers who asked their system for less motion, nothing rolls, slides or starts by itself.

## Next to PSU's own components

PSU's own commands are enough, and need no extra module, for:

- one picture: [`New-UDImage`](https://docs.devolutions.net/powershell-universal/apps/components/data-visualization/image)
- a card with a picture, a text and buttons: `New-UDCard` with `New-UDCardMedia`

## Where to read on

| Page | What it covers |
| --- | --- |
| [Key figures](numbers.md) | formats, changes, live values, several numbers side by side |
| [Carousel](carousel.md) | the five types, PSU components in slides, controls, automatic change |
| [Pictures](pictures.md) | the gallery and its layouts, before and after, allowed servers |
| [Video](video.md) | files, subtitles, events |
| [Themes](themes.md) | the `--psu-media-*` properties |
| [Commands and parameters](reference.md) | every parameter, from the help |
| [Showcase app](demo.md) | all components in one app to click through |
