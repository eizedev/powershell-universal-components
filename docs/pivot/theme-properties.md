---
title: Pivot theme properties
description: "Every CSS custom property New-UDPivotReport reads from the app's stylesheet: what it falls back to when unset, what it sets in the report, and its default in light and dark mode."
---

# Theme properties

The properties an app's stylesheet sets for the report, per light and dark mode, as
[Themes and corporate design](themes.md) shows. A property without a value falls back to the next one
in its row; without any, the report keeps the default of its mode.

| Property | Falls back to | What it sets in the report | Light | Dark |
| --- | --- | --- | --- | --- |
| `--psu-chart-1` ... `--psu-chart-12` | - | series colours of the report's chart, by position; positions without a property keep theirs | `#1771be` `#d97d00` `#00a781` `#b83186` `#933428` `#492599` `#b280d0` `#817443` `#245f4b` `#688ca0` `#74347a` `#979653` | `#71b7ff` `#ffbc82` `#2dac88` `#f881c4` `#da6134` `#8a74e5` `#e4c7f7` `#c2a300` `#49e9b8` `#688ca0` `#bf7bc5` `#8a8a57` |
| `--psu-pivot-text` | `--psu-chart-text` | text | `rgba(0, 0, 0, 0.87)` | `rgba(255, 255, 255, 0.87)` |
| `--psu-pivot-muted` | `--psu-chart-muted` | secondary text, chart labels | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-border` | `--psu-chart-axis` | borders of buttons, chips, panels and menus; the chart's axis line, unless an app sets one of the next row | `#e0e0e0` | `#3a3a3a` |
| `--psu-pivot-chart-axis` | `--psu-chart-axis` | the chart's axis line, apart from the table's lines | a grey, `#c4c4c4`; with a border of your own, that colour | a grey, `#535353`; with a border of your own, that colour |
| `--psu-pivot-grid` | `--psu-chart-grid` | lines between table cells, chart grid lines | `#eaecef` | `#2a2a2a` |
| `--psu-pivot-accent` | `--psu-chart-accent` | primary buttons, badges, links, opened menus | `#176bc4` | `#90caf9` |
| `--psu-pivot-accent-text` | - | text on the accent | `#ffffff` | `#0b1a2b` |
| `--psu-pivot-focus` | `--psu-pivot-accent`, `--psu-chart-accent` | keyboard focus ring | `#176bc4` | `#90caf9` |
| `--psu-pivot-accent-soft` | 12 % (dark 18 %) of the corporate accent over the surface | badges, opened buttons, focused inputs | `#e3effb` | `#253442` |
| `--psu-pivot-drop` | 18 % (dark 32 %) of the corporate accent over the surface | a zone while a field is dragged over it | `#d6e7f9` | `#223d58` |
| `--psu-pivot-note` | 7 % (dark 10 %) of the corporate accent over the surface | notes and hints | `#eef5fc` | `#212c37` |
| `--psu-pivot-surface` | - | background of the report and of the zones | `#ffffff` | `#1f1f1f` |
| `--psu-pivot-surface-2` | - | the zones' section, table headers, the field list's panel | `#f5f6f8` | `#262626` |
| `--psu-pivot-surface-3` | - | hovered controls, the Table/Chart switch | `#eaecef` | `#333333` |
| `--psu-pivot-surface-raised` | - | menus, popovers, the drill-down table, chart tooltips | `#ffffff` | `#262626` |
| `--psu-pivot-border-strong` | - | frame of a zone, hovered buttons and chips, the switch track, the grand-total line, scroll bars | `#c4c4c4` | `#535353` |
| `--psu-pivot-drop-border` | - | edge of a zone while a field is dragged | `#8a8a8a` | `#7a7a7a` |
| `--psu-pivot-input-border` | - | edge of a text field or a select in a menu | `#808080` | `#858585` |
| `--psu-pivot-rule` | - | line between a menu's groups | `#808080` | `#858585` |
| `--psu-pivot-total` | - | subtotals | `#f5f6f8` | `#262626` |
| `--psu-pivot-total-strong` | - | the grand total | `#eaecef` | `#303030` |
| `--psu-pivot-heat-low` | - | heatmap chart, lowest value | `#e6eff8` | `#24303c` |
| `--psu-pivot-heat-high` | - | heatmap chart, highest value; data bars in the table | `#1771be` | `#4c93d6` |
| `--psu-pivot-chart-other` | - | the grey slice "Other (n)" a pie or donut without a legend puts its smallest slices into; without a value, in the light theme the muted text, in the dark a fixed grey | `rgba(0, 0, 0, 0.62)` | `#6b7280` |
| `--psu-pivot-scale-low` | `--psu-pivot-heat-low` | colour scale of a value without colours of its own, lowest | `#e6eff8` | `#24303c` |
| `--psu-pivot-scale-mid` | - | colour scale of a value, middle: set, the scale has three colours | none | none |
| `--psu-pivot-scale-high` | `--psu-pivot-heat-high` | colour scale of a value without colours of its own, highest | `#1771be` | `#4c93d6` |
| `--psu-pivot-type-string`, `--psu-pivot-type-number`, `--psu-pivot-type-date`, `--psu-pivot-type-boolean` | `--psu-pivot-muted`, `--psu-chart-muted` | the icon of a text, number, date or yes/no field and its pill in the empty report | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-zone-rows` | - | the Rows zone: its icons, its marks in the field list, its fields' names in the table's header | `#1771be` | `#71b7ff` |
| `--psu-pivot-zone-columns` | - | the Columns zone, the same parts | `#9a5700` | `#ffbc82` |
| `--psu-pivot-zone-values` | - | the Values zone, the same parts, also on the grand total | `#0b785c` | `#2fb08c` |
| `--psu-pivot-zone-filters` | `--psu-pivot-muted`, `--psu-chart-muted` | the Filters zone, the same parts | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-zone-tint` | - | how much of its zone's colour a chip's fill takes | `16%` | `16%` |
| `--psu-pivot-zone-tint-base` | `--psu-pivot-surface` | what a chip's fill mixes the zone's colour into | `#ffffff` | `#1f1f1f` |
| `--psu-pivot-control-icon` | `--psu-pivot-muted`, `--psu-chart-muted` | a chip's grip, menu arrow and remove button | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-sort-arrow` | `--psu-pivot-accent`, `--psu-chart-accent` | the arrow behind the name of the sorted header and on its chip | `#176bc4` | `#90caf9` |
| `--psu-pivot-sort-arrow-rest` | `--psu-pivot-muted`, `--psu-chart-muted` | the up-down mark behind every other header that sorts | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-field-hover` | `--psu-pivot-surface` | a field in the field list on hover | `#ffffff` | `#1f1f1f` |
| `--psu-pivot-chart-reference` | `--psu-pivot-muted`, `--psu-chart-muted` | the chart's reference lines that belong to no series | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-chart-tile-text` | - | one text colour for all tiles of a treemap; a tile on which it does not read is drawn darker or lighter | none: light or dark by its tile | none: light or dark by its tile |
| `--psu-pivot-chart-tile-contrast` | - | the contrast a tile keeps behind that text colour; `0` keeps every tile's colour ([themes](themes.md)) | none; `4.6` with a text colour of your own | none; `4.6` with a text colour of your own |
| `--psu-pivot-chart-tile-size` | - | text size of a treemap's labels | the chart's text size | the chart's text size |
| `--psu-pivot-chart-tile-weight` | `--psu-pivot-weight-strong` | font weight of a tile's name in a treemap; the tile's value line takes `--psu-pivot-weight-normal` | `600` | `600` |
| `--psu-pivot-chart-tile-padding` | - | distance of a treemap's labels from the tile's edge | `8px` | `8px` |
| `--psu-pivot-tab-bg` | - | a tab not shown (Table, Chart): its background | `transparent` | `transparent` |
| `--psu-pivot-tab-text` | `--psu-pivot-muted`, `--psu-chart-muted` | a tab not shown: its text | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-tab-selected-bg` | `--psu-pivot-surface` | the tab shown: its background | `#ffffff` | `#1f1f1f` |
| `--psu-pivot-tab-selected-text` | `--psu-pivot-accent`, `--psu-chart-accent` | the tab shown: its text | `#176bc4` | `#90caf9` |
| `--psu-pivot-icon-button-text` | `--psu-pivot-muted`, `--psu-chart-muted` | a button with only an icon (a field's menu, Close, folding the field list): the icon | `rgba(0, 0, 0, 0.62)` | `rgba(255, 255, 255, 0.64)` |
| `--psu-pivot-icon-button-hover-bg` | `--psu-pivot-surface-3` | such a button on hover and while its menu is open | `#eaecef` | `#333333` |
| `--psu-pivot-button-border` | `--psu-pivot-border`, `--psu-chart-axis` | the frame of a button (the toolbar's, Table settings, Enlarge, Full screen) | `#e0e0e0` | `#3a3a3a` |
| `--psu-pivot-button-border-hover` | `--psu-pivot-border-strong` | the frame of a button on hover | `#c4c4c4` | `#535353` |
| `--psu-pivot-primary-bg` | `--psu-pivot-accent`, `--psu-chart-accent` | the main action of a dialog (Apply, Save, Load): its fill and frame | `#176bc4` | `#90caf9` |
| `--psu-pivot-primary-text` | `--psu-pivot-accent-text` | the main action's text | `#ffffff` | `#0b1a2b` |
| `--psu-pivot-primary-hover-bg` | - | the main action's fill on hover | 88 % of its fill, mixed with the text colour | 88 % of its fill, mixed with the text colour |
| `--psu-pivot-bar-inset` | - | a data bar's room from its cell's left and right edge, in the table and the HTML report | `3px` | `3px` |
| `--psu-pivot-help-button-text`, `--psu-pivot-help-button-border`, `--psu-pivot-help-all-text` | `--psu-pivot-accent`, `--psu-chart-accent` | the help's button **How do I…?** after More (its text, icon and frame) and **All questions** below its list | `#176bc4` | `#90caf9` |
| `--psu-pivot-help-button-bg` | `--psu-pivot-surface` | the help's button: its fill | `#ffffff` | `#1f1f1f` |
| `--psu-pivot-help-all-count-bg` | `--psu-pivot-surface-2` | the fill behind the count of All questions | `#f5f6f8` | `#262626` |
| `--psu-pivot-guide-ring` | - | the ring of the control **Show me** marks, apart from the focus ring | `#b54a00` | `#ffa65c` |
| `--psu-pivot-guide-card-border` | `--psu-pivot-guide-ring` | Show me's card: its frame and step count | `#b54a00` | `#ffa65c` |
| `--psu-pivot-guide-origin` | - | the dashed ring of the control a menu opened from (a chip, a toolbar button), from the step after it on | the guide ring, 80 % mixed into the surface | the guide ring, 60 % mixed into the surface |
| `--psu-pivot-guide-width`, `--psu-pivot-guide-origin-offset` | - | the width of Show me's ring, the card's frame and arrow; the room of the origin's ring outside its control | `3px` | `3px` |
| `--psu-pivot-guide-arrow` | - | the size of the card's arrow | `14px` | `14px` |
| `--psu-pivot-guide-card-bg` | `--psu-pivot-surface-raised` | Show me's card: its fill | `#ffffff` | `#262626` |
| `--psu-pivot-guide-card-text` | `--psu-pivot-text`, `--psu-chart-text` | Show me's card: its text | `rgba(0, 0, 0, 0.87)` | `rgba(255, 255, 255, 0.87)` |
| `--psu-pivot-guide-dim` | - | the report around what Show me marks, dimmed; none in forced colours | `rgba(0, 0, 0, 0.3)` | `rgba(0, 0, 0, 0.5)` |
| `--psu-pivot-radius` | - | corner radius of the report, panels, zones and popovers | `8px` | `8px` |
| `--psu-pivot-radius-sm` | - | corner radius of buttons, chips, notes, the fields in the field list and their hover, and a field's name in the table's header; pivotkit's smaller corners (links, a chip's grip, badges, a field's type icon) follow it. Small parts such as badges take half of it | `8px` | `8px` |
| `--psu-pivot-font` | - | font family | the page's font | the page's font |
| `--psu-pivot-font-size` | - | base text size | `max(14px, 1em)` | `max(14px, 1em)` |
| `--psu-pivot-weight-normal` | - | plain text inside a bolder part (hints, table cells) | `400` | `400` |
| `--psu-pivot-weight-medium` | - | light emphasis (row labels, segmented buttons) | `500` | `500` |
| `--psu-pivot-weight-strong` | - | titles, field chips, buttons, subtotals, the admin panel's titles | `600` | `600` |
| `--psu-pivot-weight-bold` | - | grand totals, step numbers | `700` | `700` |

The report's chart has the twelve series colours all modules share. `--psu-chart-tooltip`,
`--psu-chart-tooltip-border`, `--psu-chart-font-size`, `--psu-chart-facet-title-gap` and
`--psu-chart-axis-name-max` are ECharts only; the report's tooltips use `--psu-pivot-surface-raised`.

Next: [Themes and corporate design](themes.md), [Commands and parameters](reference.md).
