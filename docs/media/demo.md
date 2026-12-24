---
title: Media showcase app
description: "PowerShellUniversal.Component.Media.Demo - the showcase app of the media module: key figures, carousels, a gallery, before and after, a video, and a start page."
---

# Media showcase app

`PowerShellUniversal.Component.Media.Demo` is the showcase app of the [media module](index.md) as a module. Install it, and
an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.Media.Demo   # installs the media module too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.Media.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.Media.Demo).

App content (admin console > Apps > create, or a script):

```powershell
New-UDMediaShowcase
```

![Start page in the light theme: a drawing of Berlin from edge to edge with a title on it, below it three key figures and three cards](../assets/media-showcase-start-light.png#only-light)
![Start page in the dark theme: a drawing of Berlin from edge to edge with a title on it, below it three key figures and three cards](../assets/media-showcase-start-dark.png#only-dark)

| Page | What it answers |
| --- | --- |
| Start page | What does a start page look like? News from edge to edge, key figures and cards. |
| Key figures | How are the servers doing? Four numbers change every five seconds. One more stands in a card of the app. |
| Carousel | What do the sites look like, and how many servers do they have? All five types, one with buttons in its slides. |
| With PSU components | Do PSU's tables, charts, forms and tabs work in a slide? Can a select steer a carousel? The new components in tabs and in a window. |
| Gallery | Which pictures are there? The same six in each of the four layouts. |
| Before and after | What did the weekend change in the server room? |
| Video | Has everyone seen the safety film? A message appears at its end. |

![Gallery page in the light theme: six drawings of cities as squares, and below them the same six in one row of one height](../assets/media-showcase-gallery-light.png#only-light)
![Gallery page in the dark theme: six drawings of cities as squares, and below them the same six in one row of one height](../assets/media-showcase-gallery-dark.png#only-dark)

![Key figures page in the light theme: four numbers in cards with icons, and the costs in December in a card of the app](../assets/media-showcase-numbers-light.png#only-light)
![Key figures page in the dark theme: four numbers in cards with icons, and the costs in December in a card of the app](../assets/media-showcase-numbers-dark.png#only-dark)

The figures are invented. The drawings and the film come with the module, so the app loads nothing from the internet. It
writes nothing to disk and has no sign-in.

## Before you copy it

The app puts its pictures into the page as `data:` addresses, because a module cannot publish a folder. In your own app,
publish a folder and use addresses such as `/assets/berlin.jpg`: the page stays small, and the browser keeps the pictures.
The film is a `data:` address too, which an iPhone may refuse: [where to put a film](video.md#files).

The source is
[Apps/Showcase.ps1](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Media.Demo/Apps/Showcase.ps1).
