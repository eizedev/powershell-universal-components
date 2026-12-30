---
title: Themes
description: "Carousels, galleries, key figures and videos in the app's colours with the --psu-media-* CSS custom properties: colours, sizes, spacing and fonts."
---

# Themes

The components follow the app's light and dark switch. The card around them is PSU's own, so it takes the look of the
app's theme. Everything inside comes from CSS custom properties. For each value, the first one set wins:

1. the `--psu-media-*` property;
2. the shared `--psu-chart-*` property, which the [charts](../echarts/themes.md#css-custom-properties) and the other
   modules read too;
3. the module's default.

## How do key figures take my colours?

--8<-- "examples/how-do-key-figures-take-my-colours.md"

To set all components of an app, put the properties into its stylesheet
([Adding the stylesheet to an app](../pivot/themes.md#adding-the-stylesheet-to-an-app)):

```css
:root {
    --psu-media-accent: #00838f;
}
:root[data-theme="dark"] {
    --psu-media-accent: #4dd0e1;
}
```

`-Style` and `-ClassName` set one component. A gallery's picture in full size stands outside of it and takes only the
values of the app's stylesheet.

## Colours

| Property | Falls back to | Used for |
| --- | --- | --- |
| `--psu-media-accent` | `--psu-chart-accent` | the current dot, icons, links, the video's play button |
| `--psu-media-text` | `--psu-chart-text` | text and numbers |
| `--psu-media-muted` | `--psu-chart-muted` | labels, texts under a title, dots |
| `--psu-media-border` | `--psu-chart-grid` | borders of slides and buttons |
| `--psu-media-surface` | | slides and buttons |
| `--psu-media-field` | | the place of a picture that has not loaded |
| `--psu-media-good`, `--psu-media-bad` | `--psu-chart-rise`, `--psu-chart-fall` | the change of a number |
| `--psu-media-overlay`, `--psu-media-on-overlay` | | the ground and the text over a picture |
| `--psu-media-backdrop` | | the ground behind a picture in full size |
| `--psu-media-shadow` | | the shadow of the card outside PSU |

## Sizes and fonts

| Property | Default | Used for |
| --- | --- | --- |
| `--psu-media-font-size` (falls back to `--psu-chart-font-size`) | `max(14px, 1em)` | text |
| `--psu-media-font-size-small` | `13px` | the title on a picture of the gallery |
| `--psu-media-font-size-title` | `18px` | the title of a slide or a video |
| `--psu-media-font-size-number`, `--psu-media-font-size-number-small`, `--psu-media-font-size-number-large` | `32px`, `22px`, `48px` | the number, by its `-Size` |
| `--psu-media-font-family` | the app's | text |
| `--psu-media-font-weight-title` | `600` | titles |
| `--psu-media-font-weight-number` | `600` | numbers |
| `--psu-media-digit-width` | `0.62` | the widest digit as a part of the font size; a long number gets smaller to fit its card |
| `--psu-media-line-height` | `1.5` | text |
| `--psu-media-line-height-number` | `1.15` | numbers |
| `--psu-media-radius` | `8px` | the corners of slides, pictures and buttons; the card's come from PSU's theme |
| `--psu-media-control-size` | `36px` | the buttons of the carousel, the grip between two pictures |
| `--psu-media-icon-size` | `20px` | the icons in the buttons |
| `--psu-media-icon-size-number` | `20px` | the icon beside a number |
| `--psu-media-dot-size` | `8px` | the dots of the carousel |
| `--psu-media-dot-target` | `24px` | the room around a dot |
| `--psu-media-touch-target` | `44px` | the least a finger can hit of a button, a dot (in height) or a link |
| `--psu-media-dot-opacity` | `0.75` | the dots that are not current |
| `--psu-media-tint` | `8%` | the ground behind an icon and a change, and a number under the mouse |
| `--psu-media-duration` | `0.2s` | how long a change under the mouse takes |
| `--psu-media-disabled-opacity` | `0.38` | a button that leads nowhere |
| `--psu-media-thumbnail-opacity` | `0.6` | the small pictures that are not current |
| `--psu-media-slide-width` | `280px` | a slide of `Cards` and `Coverflow` |
| `--psu-media-stack-width` | `420px` | a slide of `Stack` |
| `--psu-media-image-ratio` | `16 / 9` | pictures and videos without `-Height` |
| `--psu-media-thumbnail-width` | `96px` | the small pictures below the slides |
| `--psu-media-column` | `200px` | the narrowest column of `New-UDNumberGroup` |
| `--psu-media-max-height` | `480px` | the greatest height of pictures and videos without `-Height` |
| `--psu-media-row-height`, `--psu-media-masonry-column` | `200px`, `240px` | the rows and columns of the gallery's layouts `Rows` and `Masonry`, in `px` |
| `--psu-media-zoom` | `1.04` | how much a picture of the gallery grows under the mouse |
| `--psu-media-line-width`, `--psu-media-line-shadow` | `2px`, `0 0 3px rgba(0, 0, 0, 0.6)` | the line between two pictures |
| `--psu-media-ring-width` | `2px` | the ring around a number with the focus and around the current small picture; twice as wide around every other control with the focus |
| `--psu-media-tile` | `180px` | the smallest square of the gallery; on a phone, two stand side by side |
| `--psu-media-space-1`, `--psu-media-space-2`, `--psu-media-space-3`, `--psu-media-space-4` | `4px`, `8px`, `12px`, `16px` | the spacing |

The properties on this page are the stable contract. Renaming or removing one is a breaking change
([Versioning](../versioning.md)).
