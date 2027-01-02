---
description: "Themes and layout of New-UDGantt: light and dark with the app, twelve type colours, a fixed colour per type, the --psu-gantt-* CSS custom properties, height, Enlarge, narrow containers, languages and texts."
---

# Themes and layout

The chart follows the app's light and dark switch. Every colour, size, space and font comes from a CSS
custom property with a light and a dark default. For each value, the first one set wins:

1. the `--psu-gantt-*` property;
2. the shared `--psu-chart-*` property, which the [charts](../echarts/themes.md#css-custom-properties)
   and the other modules read too;
3. the module's default.

## How does a plan take my app's colours?

--8<-- "examples/how-does-a-plan-take-my-app-s-colours.md"

To set every chart of an app, put the properties into its stylesheet:

```css
:root {
    --psu-gantt-type-1: #00589c;  /* the first type of -Types */
    --psu-gantt-panel-width: 380px;
}
:root[data-theme="dark"] {
    --psu-gantt-type-1: #7fb8e6;
}
```

## Colours

| Property | Falls back to | Used for |
| --- | --- | --- |
| `--psu-gantt-background` | | the frame, the chart, the table, the panel and the controls |
| `--psu-gantt-surface` | | the head of the table and the scale |
| `--psu-gantt-toolbar` | `--psu-gantt-surface` | the toolbar and the panel's head |
| `--psu-gantt-surface-hover` | | hovered controls |
| `--psu-gantt-text` | `--psu-chart-text` | text |
| `--psu-gantt-muted` | `--psu-chart-muted` | labels and secondary text |
| `--psu-gantt-border` | `--psu-chart-grid` | grid lines and borders |
| `--psu-gantt-border-strong` | | the border of a hovered control |
| `--psu-gantt-border-field` | `--psu-gantt-border` | the border of the search field and of the form's fields |
| `--psu-gantt-frame` | `--psu-gantt-border` | the frame around the chart |
| `--psu-gantt-scrollbar` | `--psu-gantt-border-strong` | the scrollbars' thumb |
| `--psu-gantt-accent` | `--psu-chart-accent` | the active view, focus, tasks without a type |
| `--psu-gantt-on-accent` | | text and icon on the active view |
| `--psu-gantt-highlight` | | the row of the selected task |
| `--psu-gantt-selected` | `--psu-gantt-accent` | the ring around the selected bar |
| `--psu-gantt-danger` | | Delete, errors, the sign of dates that do not fit (on the bar of a phase it has the colour of the title) |
| `--psu-gantt-type-1` ... `--psu-gantt-type-12` | `--psu-chart-1` ... `--psu-chart-12` | the colour of type n |
| `--psu-gantt-tint`, `--psu-gantt-progress-tint` | | how much of the type colour the bar of a task and its done part take (a percentage); the first also counts for the toggles of the type filter |
| `--psu-gantt-summary` | | the bars of phases without a type |
| `--psu-gantt-summary-progress-tint` | | how much of its colour the done part of a phase takes (a percentage), `100%` by default; the rest is black under a light title and white under a dark one |
| `--psu-gantt-on-summary` | | the title on the bars of all phases; without it black or white, whichever is easier to read on each phase |
| `--psu-gantt-link` | | the lines of dependencies |
| `--psu-gantt-today`, `--psu-gantt-marker` | | the lines of today and of `-Markers` |
| `--psu-gantt-free-time` | | weekends and holidays |
| `--psu-gantt-shadow`, `--psu-gantt-backdrop` | | the shadow of menus and forms, and the shade behind a form |

With more than twelve types, the colours repeat. Plan for eight or fewer: the borders and swatches of the
first eight stay apart, also with a colour vision deficiency. The default type colours reach a contrast of 3:1
against the background; they draw borders, fills and swatches, never text. A title reaches 4.5:1 on every
default colour. Tests check this.

A phase is filled with exactly the colour of its type or of `--psu-gantt-summary`, in both themes, so that it
stands out from its tasks, which have a tint. Its title turns
black or white to stay readable, for each phase on its own. That needs an opaque colour. When you set
`--psu-gantt-on-summary`, that colour counts for every phase: check it in both themes on the colour of every phase,
also of one without a type. A line under the title shows the done part, in the title's colour.

## How does a type keep its colour in every plan?

By default a type takes the colour of its position in `-Types`. In a second plan with other types, the same
type can get another colour. `-ColorMap` gives a type one fixed colour, or one for light and one for dark. It
works as in the [calendar](../eventcalendar/themes.md#how-does-a-type-keep-its-colour-in-every-calendar) and the
[charts](../echarts/themes.md#fixed-colours-per-category), so one map can serve all of them.

--8<-- "examples/how-does-a-type-keep-its-colour-in-every-plan.md"

- Give every type of the plan a colour there. A type without one keeps the colour of its position, which can
  be the same as a colour of the map.
- Names match without regard to case. A name that no type has gives a warning. With `-LoadTasks` or
  `-LoadChildren`, list in `-Types` also the types that arrive later; without `-Types` there is no warning.
- A colour name the browser does not know leaves the type the colour of its position.
- A colour in `-ColorMap` wins over the properties on this page. It also fills a phase of that type.

## Sizes and fonts

| Property | Used for |
| --- | --- |
| `--psu-gantt-font-size` (falls back to `--psu-chart-font-size`) | text |
| `--psu-gantt-font-size-small` | labels, the names of marked dates |
| `--psu-gantt-font-size-bar` (falls back to `--psu-gantt-font-size-small`) | the titles on the bars |
| `--psu-gantt-font-size-title` | the title in the panel and in the form |
| `--psu-gantt-weight-strong` | titles, labels and the names of phases |
| `--psu-gantt-radius`, `--psu-gantt-radius-small`, `--psu-gantt-bar-radius` | the corners of the frame and controls, of small parts, and of the bars |
| `--psu-gantt-filter-radius` | the corners of the type filter's toggles |
| `--psu-gantt-space-1` ... `--psu-gantt-space-4` | the spacing scale (4, 8, 12 and 16 px) |
| `--psu-gantt-control-height` | every button and the search field |
| `--psu-gantt-touch-size` | the room a finger gets on a touch screen: around a button, the search field and a bar's point, as the width of a short bar and as the height of the form's fields |
| `--psu-gantt-height` | the height when `-Height` is not given |
| `--psu-gantt-row-height`, `--psu-gantt-roadmap-row-height` | a row of the plan and of the roadmap, in pixels |
| `--psu-gantt-scale-height` | a row of the time scale, in pixels |
| `--psu-gantt-panel-width` | the detail panel beside the chart |

The colours and these sizes are the stable contract. Renaming or removing one is a breaking change
([Versioning](../versioning.md)).

## Advanced: inner sizes and stacking levels

A 0.x minor release may rename or change these. The changelog marks each such change **Breaking**.

| Property | Used for |
| --- | --- |
| `--psu-gantt-panel-collapsed-width` | the strip a collapsed panel leaves |
| `--psu-gantt-form-width`, `--psu-gantt-dialog-width`, `--psu-gantt-tip-width` | the form, a question, and the tooltip |
| `--psu-gantt-search-width`, `--psu-gantt-search-min-width`, `--psu-gantt-search-max-width` | the search field, and how far it shrinks and grows |
| `--psu-gantt-label-width`, `--psu-gantt-meter-width` | the labels in the panel, and the small progress bar |
| `--psu-gantt-title-gap` | the space between a short bar and its title where a dependency leaves the bar |
| `--psu-gantt-icon-size`, `--psu-gantt-swatch-size` | the icons, and the dots of the type filter |
| `--psu-gantt-summary-progress-width` | the line under the title for the done part of a phase, a length such as `4px`; in a low row it takes only the room under the title |
| `--psu-gantt-line-width`, `--psu-gantt-focus-width`, `--psu-gantt-selected-width`, `--psu-gantt-today-width` | lines, the focus outline, the selected bar's ring, and the lines of today and of `-Markers` |
| `--psu-gantt-scrollbar-size` | the scrollbars |
| `--psu-gantt-enlarged-layer`, `--psu-gantt-menu-layer`, `--psu-gantt-focus-layer` | the stacking levels of an enlarged chart, of menus and of a focused control |

## Layout

The chart takes the width of its container and the height of `-Height`.

- **Enlarge** lets it fill the browser window, **Full screen** the whole screen. Escape leaves both.
  A PSU modal that a script opens shows above an enlarged chart, but not on the full screen.
- Below 900 px the detail panel moves below the chart.
- At the width of a phone the chart comes first. Search, filters and the rarer tools stand behind one
  button, and the table opens in place of the chart.
- A title that does not fit into its bar stands beside it. On a phone, a long one can be cut at the edge; a
  tap on the bar shows it in full.
- `-NoToolbar`, `-NoTooltip` and `-NoPanel` leave parts out.

![The Gantt chart on a phone in the light theme: the chart with the selected task, and its details below](../assets/gantt-phone-light.png#only-light){ width="390" }
![The Gantt chart on a phone in the dark theme: the chart with the selected task, and its details below](../assets/gantt-phone-dark.png#only-dark){ width="390" }

`-ClassName` and `-Style` set one chart. The properties in the app's stylesheet set every chart.

## Language and texts

`-Locale` sets the language of the controls (English or German) and the format of dates. Without it, the
browser's language counts. Set it when your own texts are in one language. `-Labels` replaces single texts:

```powershell
New-UDGantt -Tasks $tasks -Labels @{ add = 'New step'; plan = 'Schedule'; deleteTitle = 'Remove "{title}"?' }
```

An unknown name stops the command with a list of all names. Their texts are in
[labels.js](https://github.com/eizedev/powershell-universal-components/blob/HEAD/modules/PowerShellUniversal.Component.Gantt/Components/labels.js).
A part in braces, such as `{title}`, is filled in by the chart.
