---
title: Carousel
description: "New-UDCarousel shows slides of pictures or PSU components one after the other, as cards, as coverflow, as a stack or with thumbnails."
---

# Carousel

`New-UDCarousel` shows slides that readers page through with arrows, dots, the arrow keys, the mouse or a finger. It is
built on [Swiper](https://swiperjs.com/). A slide of `New-UDCarouselSlide` holds a picture with a title, a text and a
link, or any PSU components.

## What do our sites look like?

--8<-- "examples/what-do-our-sites-look-like.md"

The pictures belong to this site: [use your own](pictures.md#where-pictures-may-come-from).

With `-AutoPlay`, the slides change by themselves every five seconds, or after `-Interval` seconds. A button stops and starts them, and they wait
while the mouse or the keyboard focus is in the carousel. After the last slide comes
the first one. With `-Loop`, the arrows do the same.

On a wall screen without mouse and keyboard, `-NoPauseButton` leaves the button out. Keep it where people read the page:
[some need to stop what moves](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

## A start page

`-FullWidth` lets the carousel reach from edge to edge of the page, up to the app's bar when it comes first:

```powershell
New-UDPage -Name 'Start' -DefaultHomePage -Content {
    New-UDCarousel -FullWidth -Height 440 -Controls Over -AutoPlay -Slides {
        New-UDCarouselSlide -Image '/assets/berlin.jpg' -Alt 'The Berlin office' -Title 'Welcome to infrastructure' -Text 'Servers, backups and requests in one place.'
        New-UDCarouselSlide -Image '/assets/oslo.jpg' -Alt 'The Oslo server room' -Title 'Oslo is live'
    }
    New-UDTypography -Text 'The rest of the page keeps its margins.'
}
```

![Start page in the light theme: a drawing of Berlin from edge to edge with a title on it, below it three key figures and three cards](../assets/media-showcase-start-light.png#only-light)
![Start page in the dark theme: a drawing of Berlin from edge to edge with a title on it, below it three key figures and three cards](../assets/media-showcase-start-dark.png#only-dark)

A carousel with `-FullWidth` stands directly on the page: [What all commands share](index.md#what-all-commands-share).

A carousel takes its width from what stands around it. In a modal, it needs `Show-UDModal -FullWidth`.

## The five types

| `-Type` | Shows | Good for |
| --- | --- | --- |
| `Slides` (default) | one slide over the whole width | a start page |
| `Cards` | several slides side by side | many small slides |
| `Coverflow` | the current slide in front, the others turned away behind it | pictures to look through |
| `Stack` | cards on top of each other | a few news items |
| `Thumbnails` | one slide, with small pictures of all below it | finding one picture |

### Cards with PSU components

--8<-- "examples/how-many-servers-does-each-site-have.md"

`-Content` takes any PSU command, such as a table, a button or a chart. Buttons and fields in a slide keep working.
Dragging a slide turns the page, except on a field, a table or an image comparison. Give any other part that needs
dragging, such as a map, the class `swiper-no-swiping`, for example with `New-UDElement` around it. In a carousel
that stands in a slide of another one, dragging and the arrow keys turn the inner one. Dragging on past its first or
last slide turns the outer one.

### Coverflow

--8<-- "examples/which-site-comes-next.md"

### Stack

--8<-- "examples/what-has-changed-this-week.md"

### Thumbnails

--8<-- "examples/where-is-the-picture-i-look-for.md"

`-Thumbnail` of a slide names a smaller picture for the row. Without it, the row uses the slide's own.

## Effects

`-Effect` changes how one slide gives way to the next with the types `Slides` and `Thumbnails`: `Slide` (default),
`Fade` or `Flip`. `-Duration` sets how long that takes, in milliseconds.

--8<-- "examples/which-effect-suits-a-start-page.md"

## Size and controls

`-Height` sets the height of the slides as CSS, such as `360px`. A bare number is pixels. Where the text stands
below the picture, it takes a part of that height. A long text makes the slide higher. Without `-Height`, a picture is 16 to 9 and at most 480 pixels high. It is cut to fill
its place, so keep what matters away from the edge.

`-Controls` sets where the arrows and dots stand: `Below` the slides, `Over` the picture, or `None`. `Over` goes only with `Slides` and
`Thumbnails`. The other types show several slides at once, and the arrows would cover them. Without controls, the
arrow keys and a finger still work, and with `-AutoPlay` the pause button stays, unless `-NoPauseButton` leaves it out.

With `-MouseWheel`, the wheel turns the slides too, and the page scrolls on at the first and the last one. A long
table or text that scrolls in a slide does so first.

A carousel hides what is not in view, and few readers page to the end. Put what everyone must see on the page, not into a
later slide.

## Events and state

- `-OnClick` runs for a click on a slide, but not for one on a link, a button, a video or a part that does not turn the page.
  Under the mouse, such a slide is tinted. `-ShowClickHint`, together with `-OnClick`, also puts a small arrow on it, which readers see without a mouse.
- `-OnChange` runs when another slide has come to the front.
- Both get `index`, from 0. Where several slides stand side by side, `-OnChange` counts the first one in view.
- Both also get `value`, the `-Value` of the slide, in `$EventData`.
- `Get-UDElement` returns `index`, `value` and `count`.
- `Set-UDElement -Id 'sites' -Properties @{ index = 2 }` goes to the third slide.
