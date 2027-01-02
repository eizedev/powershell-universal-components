---
title: Themes
description: "Light and dark forms in the app's colours with the --psu-survey-* CSS custom properties: colours, cards, sizes and fonts, a flat form without cards, and the width in a modal."
---

# Themes

The form follows the app's light and dark switch, and keeps its answers, its messages, and its step. It keeps them
also in a modal that PSU draws again. Every colour, size, and font comes from a CSS custom
property with a light and a dark default, so an app's stylesheet can change the form. For each value, the
first one set wins:

1. the `--psu-survey-*` property;
2. the shared `--psu-chart-*` property, which the [charts](../echarts/themes.md#css-custom-properties), the pivot
   report, and the calendar read too;
3. the module's default.

## How does a form take my app's colours?

--8<-- "examples/how-does-a-form-take-my-app-s-colours.md"

To set every form of an app, put the properties into its stylesheet:

```css
:root {
    --psu-survey-accent: #00838f;
}
:root[data-theme="dark"] {
    --psu-survey-accent: #4dd0e1;
    --psu-survey-on-accent: #00272b;
}
```

`-Style` and `-ClassName` set one form, with the lists its `Select` fields open.

## A flat form without cards

Every field and every group stands on a card. A form inside a card or a modal of its own often looks better without:

```css
:root {
    --psu-survey-card: transparent;
    --psu-survey-card-border: transparent;
    --psu-survey-card-padding: 0px;
}
```

Write `0px` with its unit, not `0`: the form calculates with it.

## Colours

| Property | Falls back to | Used for |
| --- | --- | --- |
| `--psu-survey-accent` | `--psu-chart-accent` | the main button, chosen options, focus, links in the form |
| `--psu-survey-on-accent` | | text and icons on the accent |
| `--psu-survey-text` | `--psu-chart-text` | text |
| `--psu-survey-muted` | `--psu-chart-muted` | notes under a label, placeholders |
| `--psu-survey-border` | `--psu-chart-grid` | borders of buttons, and lines |
| `--psu-survey-border-field` | `--psu-survey-border` | borders of what the reader fills in or switches |
| `--psu-survey-background` | | the page behind the form |
| `--psu-survey-surface` | | buttons and opened lists |
| `--psu-survey-card` | | the card of a field or group |
| `--psu-survey-card-border` | | the border of a card |
| `--psu-survey-field` | | what the reader fills in |
| `--psu-survey-error` | `--psu-chart-error` | errors, and the mark of a required field |

## Sizes and fonts

| Property | Default | Used for |
| --- | --- | --- |
| `--psu-survey-font-family` | the app's | text |
| `--psu-survey-font-size` (falls back to `--psu-chart-font-size`) | `max(14px, 1em)` | text; headings follow it |
| `--psu-survey-control-height` | `36px` | the height of fields and buttons |
| `--psu-survey-touch-size` | `44px` | their least height on a touch screen |
| `--psu-survey-card-padding` | `16px` | the space inside a card |
| `--psu-survey-radius`, `--psu-survey-radius-small` | `8px`, `4px` | the corners of cards, and of small buttons |
| `--psu-survey-space-1` ... `--psu-survey-space-4` | `4px`, `8px`, `12px`, `16px` | the spacing, from inside a control to between cards |
| `--psu-survey-width` | `480px` | the width the form asks for where the place has none, such as a modal |

The properties on this page are the stable contract. Renaming or removing one is a breaking change
([Versioning](../versioning.md)).

## Width

The form takes the width of its place. Where the place takes its width from its content, such as a PSU modal, the form
asks for `--psu-survey-width` and gets narrower when the window is. Fields with `-SameLine` move below each other when
there is no room.
