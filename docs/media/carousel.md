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

With `-AutoPlay`, the slides change by themselves after that many seconds. A button stops and starts them, and they wait
while the mouse or the keyboard focus is in the carousel. After the last slide comes
the first one. With `-Loop`, the arrows do the same.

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
dragging, such as a map, the class `swiper-no-swiping`, for example with `New-UDElement` around it. A carousel in a slide
of another carousel is not supported.

### Coverflow

--8<-- "examples/which-site-comes-next.md"

### Stack

--8<-- "examples/what-has-changed-this-week.md"

### Thumbnails

--8<-- "examples/where-is-the-picture-i-look-for.md"

`-Thumbnail` of a slide names a smaller picture for the row. Without it, the row uses the slide's own.

## Size and controls

`-Height` sets the height of the slides as CSS, such as `360px`. A bare number is pixels. Where the text stands
below the picture, it takes a part of that height. A long text makes the slide higher. Without `-Height`, a picture is 16 to 9 and at most 480 pixels high. It is cut to fill
its place, so keep what matters away from the edge.

`-Controls` sets where the arrows and dots stand: `Below` the slides, `Over` the picture, or `None`. `Over` works for `Slides` and
`Thumbnails`. The other types show several slides at once, so their controls stay below. Without controls, the
arrow keys and a finger still work, and with `-AutoPlay` the pause button stays.

A carousel hides what is not in view, and few readers page to the end. Put what everyone must see on the page, not into a
later slide.

## Events and state

- `-OnClick` runs for a click on a slide, but not for one on a link, a button, a video or a part that does not turn the page.
- `-OnChange` runs when another slide has come to the front.
- Both get `index`, from 0. Where several slides stand side by side, `-OnChange` counts the first one in view.
- Both also get `value`, the `-Value` of the slide, in `$EventData`.
- `Get-UDElement` returns `index`, `value` and `count`.
- `Set-UDElement -Id 'sites' -Properties @{ index = 2 }` goes to the third slide.
