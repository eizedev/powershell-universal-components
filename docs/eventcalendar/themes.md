---
description: "Themes and layout of New-UDEventCalendar: light and dark with the app, its frame and toolbar band, twelve type colours, a fixed colour per type, the --psu-calendar-* CSS custom properties, Enlarge and Full screen, narrow containers."
---

# Themes and layout

The calendar follows the app's light and dark switch. It sits in a frame of its own: a toolbar band
on a tinted surface, then the calendar and the detail panel.

- The band's first row holds the search, the type filter (its chips are the legend), Export, Enlarge
  and Full screen.
- The second row, over the calendar, holds back, forward and Today, the period and the views.

Every colour, size, space and font comes from a CSS custom property with a light and a dark default.
An app's stylesheet can change the calendar without touching its code. For each value, the first
one set wins:

1. the `--psu-calendar-*` property;
2. the shared `--psu-chart-*` property, which the [charts](../echarts/themes.md#css-custom-properties)
   and the pivot report read too;
3. the module's default.

## How does a calendar take my app's colours?

--8<-- "examples/how-does-a-calendar-take-my-app-s-colours.md"

To set every calendar of an app, put the properties into its stylesheet:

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
| `--psu-calendar-text` | `--psu-chart-text` | text, the outline and handle of an event held on a touch screen |
| `--psu-calendar-muted` | `--psu-chart-muted` | labels, secondary text, an event's time and subtitle (mixed with the text colour), the days outside the month |
| `--psu-calendar-border` | `--psu-chart-grid` | grid lines and borders |
| `--psu-calendar-frame` | `--psu-calendar-border` | the frame around the calendar |
| `--psu-calendar-border-strong` | | the border of a hovered control, the tip of a run |
| `--psu-calendar-border-field` | `--psu-calendar-border` | the border of the search field |
| `--psu-calendar-scrollbar` | `--psu-calendar-border-strong` | the scrollbars' thumb |
| `--psu-calendar-accent` | `--psu-chart-accent` | the selected view's fill, focus, highlights |
| `--psu-calendar-on-accent` | | text and icon on the selected view's fill |
| `--psu-calendar-today` | | today's column; in the list, today's date |
| `--psu-calendar-highlight` | | a selected range |
| `--psu-calendar-selected` | `--psu-calendar-accent` | the ring inside the event the panel shows |
| `--psu-calendar-now` | | the line at the current time |
| `--psu-calendar-danger` | | the Delete button |
| `--psu-calendar-type-1` ... `--psu-calendar-type-12` | `--psu-chart-1` ... `--psu-chart-12` | the colour of type n: the tint and border of its events and its swatch in the type filter, which is the legend |
| `--psu-calendar-event-tint` | | how much of the type colour an event's background takes (a percentage) |
| `--psu-calendar-event-border-width` | | the border of an event in its type colour; `0px` draws none |
| `--psu-calendar-history-bar` | `--psu-calendar-accent` | runs within the plan |
| `--psu-calendar-history-slow` | | runs over the plan; by default the shared orange of a status |
| `--psu-calendar-history-failed` | | failed runs, striped; by default the shared red of a status |
| `--psu-calendar-shadow` | | the shadow of the Export menu (a `box-shadow` value) |

An event is a chip in a tint of its type colour, with a fine border in the full colour. The type filter's swatches are the legend.

- The title comes first, then the time, then the subtitle, in one text size. The list shows the title
  larger.
- In the week and day views a chip shows the lines that fit whole. With room for one line, the start
  stands beside the title if it fits and the event ends the same day. An event of a few minutes is
  one line high.
- In the timeline the texts stay in view on a sideways scroll, the subtitle only while it fits whole.
- A word wider than the chip ends in "...". A very narrow chip, for example of several events at the same
  time, shows only its title.
- The tooltip and the accessible name keep the whole text.
- With more than twelve types, the colours repeat. Plan for eight or fewer: the borders and
  swatches of the first eight stay apart, also with a colour vision deficiency.

Details: the twelve default type colours reach a contrast of 3:1 against the default background of
their mode. They draw borders and swatches, never text. The chip's text reaches 4.5:1 on every tint.
Tests check this, and the distance between the first eight colours.

## How does a type keep its colour in every calendar?

By default a type takes the colour of its position in `-Types`. In a second calendar with other types,
the same type can get another colour. `-ColorMap` gives a type one fixed colour, or one for light and
one for dark. It works as in the [charts](../echarts/themes.md#fixed-colours-per-category), so one map can serve both.

--8<-- "examples/how-does-a-type-keep-its-colour-in-every-calendar.md"

- Give every type of the calendar a colour there. A type without one keeps the colour of its position,
  which can be the same as a colour of the map.
- Names match without regard to case. A name that no type has gives a warning.
- With `-LoadEvents`, give `-Types` too: the calendar takes no types from events that arrive later.
- A colour name the browser does not know leaves the type the colour of its position.
- A colour in `-ColorMap` wins over the properties on this page.

## Sizes and fonts

| Property | Used for |
| --- | --- |
| `--psu-calendar-font-size` (falls back to `--psu-chart-font-size`) | text, and the titles in the list |
| `--psu-calendar-font-size-small` | labels, the panel's fields |
| `--psu-calendar-font-size-event` (falls back to `--psu-calendar-font-size-small`) | an event's title, time and subtitle |
| `--psu-calendar-font-size-title` | the date range and the panel's title |
| `--psu-calendar-weight-strong` | titles and labels |
| `--psu-calendar-radius`, `--psu-calendar-radius-small` | rounded corners of the frame and controls, of events and chips |
| `--psu-calendar-space-1` ... `--psu-calendar-space-4` | the spacing scale, from the gap inside a control to the space between blocks (4, 8, 12 and 16 px) |
| `--psu-calendar-control-height` | every button and the search field |
| `--psu-calendar-touch-size` | the room a finger gets around a button and the search field on a touch screen |
| `--psu-calendar-height` | the calendar's height when `-Height` is not given |
| `--psu-calendar-panel-width` | the detail panel's width beside the calendar |
| `--psu-calendar-panel-collapsed-width` | the strip a collapsed panel leaves |
| `--psu-calendar-filter-radius` | the corners of the type filter's chips |

The colours and the properties in this table are the stable contract. Renaming or removing one is a
breaking change ([Versioning](../versioning.md)).

A flat calendar without its own surface, for a page that frames it already:

```css
:root {
    --psu-calendar-frame: transparent;
    --psu-calendar-toolbar: transparent;
}
```

## Advanced: inner sizes and stacking levels

These follow how PSU and EventCalendar draw. A 0.x minor release may rename or change them. The
changelog marks each such change **Breaking** ([Versioning](../versioning.md)).

| Property | Used for |
| --- | --- |
| `--psu-calendar-slot-width` | the width of one column of the resource timeline, in pixels; the timeline scrolls sideways rather than squeezing its events |
| `--psu-calendar-history-height` | the run history bars |
| `--psu-calendar-line-width`, `--psu-calendar-focus-width` | lines, and the focus outline (dashed on an event, in the text colour) |
| `--psu-calendar-selected-width` | the ring inside the event the panel shows |
| `--psu-calendar-search-width`, `--psu-calendar-search-min-width`, `--psu-calendar-search-max-width` | the search field's width where the row has room, and how far it shrinks and grows |
| `--psu-calendar-label-width` | the least width of a field's label in the panel |
| `--psu-calendar-divider-width` | the divider between calendar and panel (its hit area; wider on a touch screen) |
| `--psu-calendar-event-min-width` | the least width of an event, so a short one still shows the start of its title; a length, not a percentage |
| `--psu-calendar-event-gap` | the gap inside the ring of the selected event and inside the dashed line of a focused one, `0px` for none |
| `--psu-calendar-swatch-size` | the colour squares of the type filter and the run legend |
| `--psu-calendar-icon-size` | the line icons of the buttons and the search field |
| `--psu-calendar-scrollbar-size` | the width of the scrollbars |
| `--psu-calendar-focus-layer` | the stacking level of a focused control over its neighbours, and of an event's ring over its texts |
| `--psu-calendar-handle-layer` | the stacking level of the handles of an event held on a touch screen: above its ring |
| `--psu-calendar-enlarged-layer` | the stacking level of an enlarged calendar: above PSU's app bar, below its modals |
| `--psu-calendar-menu-layer` | the stacking level of the Export menu over the calendar's events |

## Layout

The calendar takes the width of its container and `-Height` (default: `--psu-calendar-height`).

- The panel sits beside it, behind a divider. Readers can make the panel 20 to 60 % of the width. Its
  starting width (`--psu-calendar-panel-width`) is always allowed too, even outside that range. Once
  the divider has been moved, the calendar keeps at least 20 %.
- A moved panel keeps its share when the window changes. A panel at its starting width follows
  `--psu-calendar-panel-width`.
- With the divider focused, the arrow keys move it. Home gives the panel its least width, End its most.
- The button in the panel's head collapses the panel to a narrow strip, and the calendar takes the
  width. A click on an event, or Enter, opens the panel again with that event, and the divider goes
  back to where it was.
- **Enlarge** lets the calendar fill the browser window, over the page, with its whole toolbar.
- **Full screen** puts the calendar on the whole screen.
- Escape or the same button leaves both.
- A PSU modal opened from an event shows above an enlarged calendar, but not on the full screen.

In a narrow container:

- Below 760 px the panel moves below the calendar.
- When a toolbar row's buttons do not fit in one line, or the row is narrower than 36 em, the buttons
  show icons only. Today keeps its text. The names stay for screen readers and show as tips on hover
  and focus. Only if that is not enough do the rows wrap, by whole groups.
- Below 30 em the search takes a line of its own.

So the calendar fits a narrow column, a modal, a tab or an expansion panel. A click on an event
scrolls the panel into view. A calendar in a closed tab or panel draws when it is shown.

`-ClassName` and `-Style` set one calendar. The properties in the app's stylesheet set every calendar.
