---
description: "Themes of the tour module: light and dark with the app, the --psu-tour-* CSS custom properties, texts and languages, keyboard, screen readers and phones."
---

# Themes and accessibility

The windows look like PSU's own and follow the app's light and dark switch. The accent colour marks what leads
on: the button Next, the hint points and the checklist's button.

Every colour, size, space and font comes from a CSS custom property with a light and a dark default. For
each value, the first one set wins:

1. a parameter such as `-OverlayColor`, where there is one;
2. the `--psu-tour-*` property;
3. the shared `--psu-chart-*` property, which the [charts](../echarts/themes.md#css-custom-properties) read too;
4. the module's default.

## How does a tour take my app's colours?

--8<-- "examples/how-does-a-tour-take-my-app-s-colours.md"

A tour of the [showcase app](demo.md) sets the accent, the corners and the colour of the page around it, words
its own buttons and hides the progress:

![The page Building blocks in the light theme: a tour with a green button dims the page in green](../assets/tour-showcase-look-light.png#only-light)
![The page Building blocks in the dark theme: a tour with a green button dims the page in green](../assets/tour-showcase-look-dark.png#only-dark)

To set every tour of an app, put the properties into its stylesheet:

```css
:root {
    --psu-tour-accent: #00589c;
    --psu-tour-width: 420px;
}
:root[data-theme="dark"] {
    --psu-tour-accent: #7fb8e6;
    --psu-tour-on-accent: #0b1a2b;
}
```

## Colours

| Property | Used for |
| --- | --- |
| `--psu-tour-accent` (falls back to `--psu-chart-accent`), `--psu-tour-on-accent` | Next, links in `-Content`, hint points, the progress bar; the text on them |
| `--psu-tour-text` (falls back to `--psu-chart-text`) | titles and texts |
| `--psu-tour-muted` (falls back to `--psu-chart-muted`) | the text below a title, "2 of 5" |
| `--psu-tour-background`, `--psu-tour-border` | windows and the checklist |
| `--psu-tour-launcher-background`, `--psu-tour-launcher-text`, `--psu-tour-launcher-border` | the checklist's button; without them the accent colour, the text on it and no border |
| `--psu-tour-hover` | a button without a fill, or an item, under the pointer |
| `--psu-tour-instruction` | the row that says what to do |
| `--psu-tour-warning` | the message to a wrong value |
| `--psu-tour-success`, `--psu-tour-on-success` | what is done, and the tick on it |
| `--psu-tour-overlay`, `--psu-tour-overlay-opacity` | the dimmed page |
| `--psu-tour-ring`, `--psu-tour-ring-width` | the line around the light; without it, the accent colour in the dark theme and none in the light one |
| `--psu-tour-shadow` | the windows' shadow |
| `--psu-tour-dim` | the opacity of a button that does nothing yet |

## Sizes and fonts

| Property | Used for |
| --- | --- |
| `--psu-tour-width`, `--psu-tour-min-width` | how wide a window gets, and at least is |
| `--psu-tour-content-height` | the height from which `-Content` scrolls |
| `--psu-tour-checklist-width` | the checklist |
| `--psu-tour-font-family`, `--psu-tour-font-size`, `--psu-tour-title-size`, `--psu-tour-small-size` | texts; the font is the app's without it, and the size falls back to `--psu-chart-font-size` |
| `--psu-tour-title-weight`, `--psu-tour-button-weight`, `--psu-tour-line-height` | titles, buttons, lines |
| `--psu-tour-radius`, `--psu-tour-radius-small`, `--psu-tour-launcher-radius` | corners of windows, of buttons, of the checklist's button |
| `--psu-tour-space-1` ... `--psu-tour-space-4` | the spacing scale (4, 8, 12 and 16 px) |
| `--psu-tour-control-height`, `--psu-tour-touch-height` | buttons, and buttons on a touch screen |
| `--psu-tour-arrow`, `--psu-tour-beacon-size`, `--psu-tour-check-size`, `--psu-tour-bar-height`, `--psu-tour-focus-width` | the arrow, the hint points, the ticks, the progress bar, the focus ring |
| `--psu-tour-stage-padding`, `--psu-tour-stage-radius`, `--psu-tour-offset`, `--psu-tour-duration` | plain numbers: the light around a component, the window's distance to it (in pixels) and the time the light takes (in milliseconds) |

`-Style` does not reach the dimmed page and these plain numbers. For one tour, use `-OverlayColor`, `-OverlayOpacity`,
`-StagePadding`, `-StageRadius`, `-PopoverOffset` and `-Duration`.

The properties in these two tables are the stable contract. Renaming or removing one is a breaking change
([Versioning](../versioning.md)).

Five more place the layers over PSU's own: `--psu-tour-layer`, `--psu-tour-checklist-layer` (hint points and checklist),
`--psu-tour-modal-layer` (a hint point in a modal), `--psu-tour-window-layer` and `--psu-tour-list-layer`
(lists PSU opens during a tour). They follow how PSU draws, so a 0.x minor release may change them.

`-Style` sets CSS for the windows of one tour or step, `-ClassName` gives them a class for your stylesheet.

## Texts and languages

The module's own texts, such as Next and "2 of 5", come in English and German and follow the browser's
language. `-Locale de-DE` sets it. Do that when your steps are in one language. `-Labels @{ next = 'Go on' }` replaces single texts, and so adds any
other language.

## Keyboard and screen readers

- The arrow keys lead through a tour, Escape ends it, Tab stays inside the window and what the step points at.
- The focus goes into the window with each step, and back to where it was at the end.
- Titles, texts and messages are marked up for screen readers, and a hint point says what it is about. This is not
  tested with a screen reader yet.
- A reader who asked the system for less motion sees none.
- On a touch screen, buttons and the circles of the checklist take a tap on 44 px. In a window as narrow as a phone's, the windows and
  the checklist take the width there is. This is checked in desktop browsers, not on a phone.

`-NoClose`, `-NoKeyboard` and `-LockScroll` take ways out from the reader. Use them only where you must. In a tour with
`-NoClose`, use no step with `-Instruction` or `-OnCheck` at an element that can go away while it shows.

Next: [Showcase app](demo.md).
