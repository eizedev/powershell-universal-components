---
description: "Themes and layout of New-UDEventCalendar: light and dark with the app, twelve type colours, the --psu-calendar-* CSS custom properties, height and narrow containers."
---

# Themes and layout

The calendar follows the app's light and dark switch. Every colour, size and font it shows comes from
a CSS custom property with a light and a dark default, so an app's stylesheet changes the calendar
without touching it. The order: a `--psu-calendar-*` property wins, then the shared `--psu-chart-*`
property that the [charts](../echarts/themes.md#css-custom-properties) and the pivot report read too,
then the module's default.

--8<-- "examples/a-calendar-in-your-colours.md"

For every calendar of an app, in its stylesheet:

```css
:root {
    --psu-calendar-type-1: #00589c;  /* the first type of -Types */
    --psu-calendar-panel-width: 380px;
}
:root[data-theme="dark"] {
    --psu-calendar-type-1: #7fb8e6;
}
```

## Colours

| Property | Falls back to | Used for |
| --- | --- | --- |
| `--psu-calendar-background` | | the calendar, the panel and the controls |
| `--psu-calendar-surface` | | headers, group rows, hovered controls |
| `--psu-calendar-text` | `--psu-chart-text` | text |
| `--psu-calendar-muted` | `--psu-chart-muted` | times, labels, secondary text |
| `--psu-calendar-border` | `--psu-chart-grid` | grid lines and borders |
| `--psu-calendar-accent` | `--psu-chart-accent` | the selected view, focus, highlights |
| `--psu-calendar-today` | | today's column |
| `--psu-calendar-highlight` | | a selected range |
| `--psu-calendar-now` | | the line at the current time |
| `--psu-calendar-danger` | | the Delete button |
| `--psu-calendar-type-1` ... `--psu-calendar-type-12` | `--psu-chart-1` ... `--psu-chart-12` | the colour of type n: the event's bar and its tint |
| `--psu-calendar-event-tint` | | how much of the type colour an event's background takes (a percentage) |
| `--psu-calendar-history-bar` | `--psu-calendar-accent` | runs within the plan |
| `--psu-calendar-history-slow` | | runs over the plan |
| `--psu-calendar-history-failed` | | failed runs |

The twelve default type colours each have a contrast of at least 4.5:1 to the default background of
their mode. With more than twelve types the colours repeat.

## Sizes and fonts

| Property | Used for |
| --- | --- |
| `--psu-calendar-font-size` (falls back to `--psu-chart-font-size`) | text |
| `--psu-calendar-font-size-small` | times, labels, the panel's fields |
| `--psu-calendar-font-size-title` | the date range and the panel's title |
| `--psu-calendar-weight-strong` | titles and labels |
| `--psu-calendar-radius`, `--psu-calendar-radius-small` | rounded corners of the frame and controls, of events and chips |
| `--psu-calendar-gap` | space between the parts |
| `--psu-calendar-height` | the calendar's height when `-Height` is not given |
| `--psu-calendar-panel-width` | the detail panel's width beside the calendar |
| `--psu-calendar-slot-width` | the width of one column of the resource timeline |
| `--psu-calendar-control-height` | buttons and the search field |
| `--psu-calendar-event-bar-width` | the coloured bar at an event's start |
| `--psu-calendar-history-height` | the run history bars |
| `--psu-calendar-line-width`, `--psu-calendar-focus-width` | lines, and the focus outline |

## Layout

The calendar takes the width of its container and `-Height` (default: `--psu-calendar-height`); the
panel sits beside it. In a container narrower than 760 px the panel moves below the calendar and the
toolbar wraps, so it works in a narrow column, a modal, a tab or an expansion panel. A calendar in a
closed tab or panel draws when it is shown. `-ClassName` and `-Style` set one calendar; the properties
set every calendar of the app.
