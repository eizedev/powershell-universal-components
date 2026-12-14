---
description: "Themes and layout of New-UDEventCalendar: light and dark with the app, its frame and toolbar band, twelve type colours, the --psu-calendar-* CSS custom properties, Enlarge and Full screen, narrow containers."
---

# Themes and layout

The calendar follows the app's light and dark switch. It sits in a frame of its own on the page: a
toolbar band on a tinted surface, then the calendar and the detail panel. The band's first row holds the
search, the type filter (its chips are the legend), Export, Enlarge and Full screen. The second row,
over the calendar beside the panel's head, holds back, forward and Today, the period in the middle and
the views. Every colour, size, space
and font it shows comes from a CSS custom property with a light and a dark default, so an app's
stylesheet changes the calendar without touching it. The order: a `--psu-calendar-*` property wins, then the shared `--psu-chart-*`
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
| `--psu-calendar-background` | | the frame, the calendar, the panel and the controls |
| `--psu-calendar-surface` | | headers and group rows |
| `--psu-calendar-toolbar` | `--psu-calendar-surface` | the toolbar band and the panel's head |
| `--psu-calendar-surface-hover` | | hovered controls and list rows |
| `--psu-calendar-text` | `--psu-chart-text` | text |
| `--psu-calendar-muted` | `--psu-chart-muted` | times, labels, secondary text, the days outside the month |
| `--psu-calendar-border` | `--psu-chart-grid` | grid lines and borders |
| `--psu-calendar-frame` | `--psu-calendar-border` | the frame around the calendar |
| `--psu-calendar-border-strong` | | the border of a hovered control, the tip of a run |
| `--psu-calendar-scrollbar` | `--psu-calendar-border-strong` | the scrollbars' thumb |
| `--psu-calendar-accent` | `--psu-chart-accent` | the selected view's fill, focus, highlights |
| `--psu-calendar-on-accent` | | text and icon on the selected view's fill |
| `--psu-calendar-today` | | today's column; in the list, today's date |
| `--psu-calendar-highlight` | | a selected range |
| `--psu-calendar-selected` | `--psu-calendar-text` | the ring inside the event the panel shows |
| `--psu-calendar-now` | | the line at the current time |
| `--psu-calendar-danger` | | the Delete button |
| `--psu-calendar-type-1` ... `--psu-calendar-type-12` | `--psu-chart-1` ... `--psu-chart-12` | the colour of type n: the tint of its events and its swatch in the type filter, which is the legend |
| `--psu-calendar-event-tint` | | how much of the type colour an event's background takes (a percentage) |
| `--psu-calendar-history-bar` | `--psu-calendar-accent` | runs within the plan |
| `--psu-calendar-history-slow` | | runs over the plan |
| `--psu-calendar-history-failed` | | failed runs |
| `--psu-calendar-shadow` | | the shadow of the Export menu (a `box-shadow` value) |

An event is a chip in a calm tint of its type colour, with no stripe; the type filter's swatches are
its legend. The title comes first: where a chip is short the time steps aside, and a chip too narrow
for a readable start shows only its tint. Its tooltip and accessible name keep the whole text. The
twelve default type colours reach 4.5:1 against the default background of their mode, and the
chip's text reaches 4.5:1 on every tint (a test checks both). With more than twelve types the colours
repeat.

## Sizes and fonts

| Property | Used for |
| --- | --- |
| `--psu-calendar-font-size` (falls back to `--psu-chart-font-size`) | text |
| `--psu-calendar-font-size-small` | times, labels, the panel's fields |
| `--psu-calendar-font-size-title` | the date range and the panel's title |
| `--psu-calendar-weight-strong` | titles and labels |
| `--psu-calendar-radius`, `--psu-calendar-radius-small` | rounded corners of the frame and controls, of events and chips |
| `--psu-calendar-space-1` ... `--psu-calendar-space-4` | the spacing scale, from the gap inside a control to the space between blocks (0.25, 0.5, 0.75 and 1 rem) |
| `--psu-calendar-control-height` | every button and the search field |
| `--psu-calendar-height` | the calendar's height when `-Height` is not given |
| `--psu-calendar-panel-width` | the detail panel's width beside the calendar |
| `--psu-calendar-panel-collapsed-width` | the strip a collapsed panel leaves |
| `--psu-calendar-search-width`, `--psu-calendar-search-min-width`, `--psu-calendar-search-max-width` | the search field's width where the row has room, and how far it shrinks and grows |
| `--psu-calendar-filter-radius` | the corners of the type filter's chips |
| `--psu-calendar-label-width` | the least width of a field's label in the panel |
| `--psu-calendar-slot-width` | the width of one column of the resource timeline, in pixels; the timeline scrolls sideways rather than squeezing its events |
| `--psu-calendar-divider-width` | the divider between calendar and panel (its hit area; wider on a touch screen) |
| `--psu-calendar-event-min-width` | the least width of an event, so a short one still shows the start of its title |
| `--psu-calendar-swatch-size` | the colour squares of the type filter and the run legend |
| `--psu-calendar-icon-size` | the line icons of the buttons and the search field |
| `--psu-calendar-history-height` | the run history bars |
| `--psu-calendar-line-width`, `--psu-calendar-focus-width` | lines, and the focus outline |
| `--psu-calendar-selected-width` | the ring inside the event the panel shows |
| `--psu-calendar-scrollbar-size` | the width of the scrollbars |
| `--psu-calendar-focus-layer` | the stacking level of a focused control over its neighbours |
| `--psu-calendar-enlarged-layer` | the stacking level of an enlarged calendar: above PSU's app bar, below its modals |
| `--psu-calendar-menu-layer` | the stacking level of the Export menu over the calendar's events |

The colours, fonts, radii, the spacing scale, `--psu-calendar-control-height`, `--psu-calendar-height`
and the panel's widths are the stable contract: renaming or removing one is a breaking change. The
stacking levels (`--psu-calendar-*-layer`) and the sizes of inner parts (the divider, scrollbars,
swatches, icons, the event's least width, the search field's widths, the label width) follow how PSU
and EventCalendar draw and may change in a 0.x minor release; the changelog names each change
([Versioning](../versioning.md)).

A flat calendar without its own surface, for a page that frames it already:

```css
:root {
    --psu-calendar-frame: transparent;
    --psu-calendar-toolbar: transparent;
}
```

## Layout

The calendar takes the width of its container and `-Height` (default: `--psu-calendar-height`).

- The panel sits beside it, behind a divider the reader moves; the calendar keeps 40 to 80 % of the
  width.
- The button in the panel's head collapses the panel to a narrow strip, and the calendar takes the
  width.
- **Enlarge** lets the calendar take the whole window above the page, with its whole toolbar.
  **Full screen** puts it on the screen. Escape or the same button leaves both.
- A PSU modal opened from an event shows above an enlarged calendar, but not on the full screen.

In a narrow container:

- Below 760 px the panel moves below the calendar.
- A toolbar row whose buttons do not fit in one line with their texts, or that is narrower than
  36 em, shows them as icons only. Their names stay for screen readers and show as tips on hover and
  focus; Today keeps its text. Only then do the rows wrap, by whole groups.
- Below 30 em the search takes a line of its own.

So it works in a narrow column, a modal, a tab or an expansion panel. A click on an event scrolls
the panel into view, and a calendar in a closed tab or panel draws when it is shown.

`-ClassName` and `-Style` set one calendar; the properties set every calendar of the app.
