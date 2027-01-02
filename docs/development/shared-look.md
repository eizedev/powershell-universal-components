---
title: The shared look
description: The colours, text sizes, corners, spacing and button heights every component takes, and how a module differs from them.
---

# The shared look

Components take their look from the same values, so an app with several of them looks like one. What still differs is in
the list of the [module standard](module-standard.md#check-a-module). The values
stand in `shared/css/base-values.css`. How they reach a component and how an app changes them is in the
[module standard](module-standard.md#5-it-fits-the-app).

## Colours

- Choose a colour by its job: telling things apart, an amount, two directions, or a status
  ([why](../decisions/0016-a-colour-has-one-job.md)).
- Types and data series take their colours from the shared row in `shared/css/base-values.css`, in its order.
  The row only grows at its end. Eight colours are easy to tell apart. With more types, names or a group
  "Other" have to help.
- A type that needs a fixed colour gets it by name, with `-ColorMap`, not by its position.
- An amount uses light to dark steps of one colour. Two directions, such as a temperature, use blue to red or
  blue to orange (`--psu-default-direction-*`), with a neutral middle the app can set. Nothing else gets a gradient.
- Orange and green as text or as a symbol on a light tint take `--psu-default-orange-text` and
  `--psu-default-green-text`. The colours of the row are made for areas and are too pale for text.
- A chart writes on its colours in white or in `--psu-default-on-fill`, whichever has the better contrast with the
  fill. A module that only tints a surface keeps its normal text; Gantt takes black or white on a phase.
- The edge of what the reader fills in or switches takes `--psu-default-border-field`, which reaches 3:1. Cards and
  buttons keep the lighter borders.
- The line at the current time or day takes `--psu-default-now`.
- Good, warning and bad have shared colours of their own (`--psu-default-status-*` in the same file), always with
  text or a symbol.
- Shapes that show data in a chart, such as bars and slices, have the full colour. The tint is for events and
  tasks in the calendar and the Gantt module.

## Sizes

The steps stand in `shared/css/base-values.css`. A value between two steps takes the nearer one.

| What | Steps |
| --- | --- |
| Text | 14 px; small text and text in a chart 13 px; at a width of up to 520 px 12 px, and 11 px where little room is left |
| Titles | 18 px, narrow 16 px |
| Corners | 8 px for surfaces, 4 px for small parts, fully round for chips |
| One large number, such as on a tile or in a gauge | 24, 32 and 48 px, in a narrow drawing 18 px |
| Buttons and fields | 36 px high; on a touch screen a finger gets 44 px ([how](#touch-screens)) |
| Spacing | 2, 4, 6, 8, 12, 16, 24 and 32 px |

Text grows with the app's font. A chart draws on a canvas and grows with `--psu-chart-font-size` instead. The buttons
of its toolbox are symbols of 16 px, 24 px from one to the next.

## Touch screens

A finger needs 44 px (`--psu-default-touch-size`), under `@media (pointer: coarse)`:

- A button in a toolbar keeps its look. An invisible area around it takes the tap, over the gaps of 8 px to its neighbours.
  So the toolbar takes no more room on a phone.
- A field is 44 px high, and so are the buttons of a Survey form, since a form has the room. The choices in a list
  stand 44 px apart.

With a mouse nothing changes.

## Little room

A wide screen comes first. Where a drawing gets too narrow for its text:

- Measure the text the reader sees, after formatting, in the app's font and its real size. Leave room for it before drawing.
- Break a name only at spaces, never inside a word. If all names fit that way, show all of them.
- If they do not fit, turn them or leave some out. Do not let them overlap or run over the edge.
- Numbers stay. They get smaller before they go, in the cells of a heatmap down to 8 px. A number stands there
  whole or not at all: a cut one reads as another number.
- Where a cell is too narrow for a small drawing and its value side by side, the value stands above the drawing.
- What is left out stays reachable, such as in a tooltip on a tap.
- Text keeps its size when a drawing is scaled to its room.

## Text over a drawing

Text that has to stand on a chart or a picture, such as the name of a target line, gets a ground of its own:

- The ground has the colour of the surface and covers it by `--psu-default-ground-opacity`, so the values under it still
  show through. In ECharts an app changes that with `--psu-chart-ground-opacity`.
- A text that would not stand out on that colour gets a dark or light ground. A ground the app sets stays.
- First look for a place where the text covers nothing.

## Items and marks

- An item with text, such as an event or a task, has a tint of its colour, a fine border in the full colour
  and the normal text colour.
- A selected item has a solid ring in the accent colour. It must stand out on an item of the same colour too.
- The selected row of a list or a table has a ground with a little of the accent colour in it, `--psu-default-highlight-share`,
  so it follows an app's accent. Grey grounds are for the mouse over something and for menus. In a list of its own the row has
  small round corners and a gap of 8 px to the edges, without a coloured bar. With high contrast switched on in the system it has a ring too.
- A button has the fine border of a frame (`--psu-default-border`), also one that looks like a search field and opens a dialog.
  The darker edge (`--psu-default-border-field`) is for what the reader types into or chooses from.
- A dialog shades the page behind it (`--psu-default-dialog-backdrop`) and has the surface, border, corners and shadow of a menu.
  A tour shades more, because it points at one place of the page.
- Where the keyboard moves from item to item, its position is a dashed line, so it differs from the selection.
  Buttons and fields keep the solid outline.

## Differences

- `npm run standard` fails for a default that is none of the shared values. The value goes into the list of
  exceptions with its reason, and a maintainer confirms it ([Check a module](module-standard.md#check-a-module)).
- A module may differ from the rules for colours, items and marks. Its page on themes says where and why.
