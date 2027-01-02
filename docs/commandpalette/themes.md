---
description: "Look and texts of a PSU command palette: parts you can switch off, width and place, the --psu-commandpalette-* CSS custom properties, light and dark, languages, keyboard and screen readers."
---

# Look and texts

## What can I switch off?

| Part | Parameter |
| --- | --- |
| the button in the header | `-NoButton` |
| Ctrl+K | `-NoShortcut`, or other keys with `-Shortcut 'Mod+Shift+P'` |
| the help behind `?` | `-NoHelp` |
| what the reader used last | `-NoRecent` |
| the hints on prefixes and keys | `-NoHints` |
| the movement when it opens and closes | `-NoAnimation`; readers who switched motion off in their system see none anyway |
| details beside the list | leave `-Details` out, or show them below the entry with `-DetailsPosition Inline` |
| searching while typing, for all sources | `-PrefixOnly` |
| the names of sources that found nothing, or still search | [`-EmptySources Hidden`, `-SearchingSources Hidden`](search.md#when-a-source-finds-nothing) |
| the palette staying open after Ctrl+Enter | `-CloseOnNewTab` |

`-SectionOrder 'Servers', 'Actions'` puts these headings first. The others follow: pages and entries, then the
sources as they are given.

Without a button, readers on a phone or with a mouse have no way in. Give them one of your own with
[`Show-UDCommandPalette`](entries.md#open-it-from-a-script).

## The help

`?` in the empty field opens it, and so does the button **Help** in the window's last line. Typing `shortcuts`, `keys` or `help` finds it too.
It shows, as far as there is something:

1. the keys of your entries, from `-Shortcut`
2. what can be searched: each source with its prefix and `-Description`
3. the keys of the palette
4. entries with `-InHelp`, such as your own documentation:

```powershell
New-UDCommandItem -Text 'Documentation' -Href 'https://docs.example.com' -InHelp
```

Such an entry is a normal entry too. Only what the reader may see stands in the help. A part with more than eight entries is one line
that opens them; `-HelpGroupSize` changes the number. Typing narrows the help, also within such a part.

## How do I give one palette its own look?

--8<-- "examples/how-do-i-give-one-palette-its-own-look.md"

`-Width` and `-Height` set the window's width and the list's greatest height. With `-ClassName`, the look goes into the
app's stylesheet:

```css
.brand-palette {
    --psu-commandpalette-accent: #0f766e;
    --psu-commandpalette-top: 20vh;
    --psu-commandpalette-backdrop: rgba(0, 0, 0, 0.4);
}
```

The button in the header has properties of its own, so it can look different from the window. This one has no frame and square
corners:

```css
:root {
    --psu-commandpalette-button-line-width: 0;
    --psu-commandpalette-button-radius: 0;
    --psu-commandpalette-button-background: transparent;
}
```

To set every palette of an app, put the properties on `:root`. For each value, the first one set wins: a parameter such as
`-Width`, the `--psu-commandpalette-*` property, the shared
[`--psu-chart-*`](../echarts/themes.md#css-custom-properties) property where there is one, the module's default. Light and dark
follow the app's switch.

| Property | Used for |
| --- | --- |
| `--psu-commandpalette-background`, `--psu-commandpalette-border`, `--psu-commandpalette-shadow` | the window |
| `--psu-commandpalette-text` (falls back to `--psu-chart-text`), `--psu-commandpalette-muted` (`--psu-chart-muted`) | entries; descriptions and headings |
| `--psu-commandpalette-accent` (falls back to `--psu-chart-accent`), `--psu-commandpalette-hover` | the focus, steps such as **Show all** and the loading wheel; the ground of a button under the mouse |
| `--psu-commandpalette-selected-background`, `--psu-commandpalette-selected-text`, `--psu-commandpalette-selected-muted`, `--psu-commandpalette-selected-line-width` | the selected entry: ground, text, description, and a line at its left edge in the accent colour (none without a value) |
| `--psu-commandpalette-row-inset`, `--psu-commandpalette-row-radius` | the gap between an entry and the edges of the list; its corners |
| `--psu-commandpalette-field-background`, `--psu-commandpalette-field-font-size` | the line with the text field |
| `--psu-commandpalette-details-background` | the details beside the list |
| `--psu-commandpalette-key-background`, `--psu-commandpalette-key-text`, `--psu-commandpalette-key-border` | the keys, such as Esc |
| `--psu-commandpalette-bar-background`, `--psu-commandpalette-bar-text`, `--psu-commandpalette-bar-muted` | the bar with the sources that still search or found nothing: ground, their names, the words before them |
| `--psu-commandpalette-danger` | a source that does not answer |
| `--psu-commandpalette-button-background`, `--psu-commandpalette-button-hover`, `--psu-commandpalette-button-text`, `--psu-commandpalette-button-border`, `--psu-commandpalette-button-line-width`, `--psu-commandpalette-button-radius` | the button in the page alone; without them it looks like the window |
| `--psu-commandpalette-border-field`, `--psu-commandpalette-focus-width` | the colour of the button's frame; the ring around what has the focus |
| `--psu-commandpalette-width`, `--psu-commandpalette-width-details`, `--psu-commandpalette-details-share` | the window's width, its width with details, and their share of it |
| `--psu-commandpalette-top`, `--psu-commandpalette-list-height` | the distance from the top; the list's greatest height |
| `--psu-commandpalette-backdrop` | the page behind it, `transparent` without a value |
| `--psu-commandpalette-row-height`, `--psu-commandpalette-control-height`, `--psu-commandpalette-field-width`, `--psu-commandpalette-icon-size` | an entry; the button; a column of details below an entry; the icons |
| `--psu-commandpalette-touch-size`, `--psu-commandpalette-field-font-size-touch` | on a touch screen: the least height of the buttons, and the text size of the field |
| `--psu-commandpalette-font-family`, `--psu-commandpalette-font-size` (falls back to `--psu-chart-font-size`), `--psu-commandpalette-font-size-small`, `--psu-commandpalette-weight-strong`, `--psu-commandpalette-line-height` | the texts |
| `--psu-commandpalette-radius`, `--psu-commandpalette-radius-small`, `--psu-commandpalette-filter-radius`, `--psu-commandpalette-line-width` | corners and lines |
| `--psu-commandpalette-space-1`, `--psu-commandpalette-space-2`, `--psu-commandpalette-space-3`, `--psu-commandpalette-space-4` | the spacing scale (4, 8, 12 and 16 px) |
| `--psu-commandpalette-spin-duration` | one turn of the loading wheel |
| `--psu-commandpalette-layer` | the layer: above PSU's modals, below its messages |

These properties are the stable contract ([Versioning](../versioning.md)).

## Languages

English and German are built in. Without `-Locale` the palette follows the reader's browser. `-Labels` replaces single texts:

```powershell
New-UDCommandPalette -Id 'palette' -Locale en-GB -Labels @{ button = 'Find'; placeholder = 'Find anything'; placeholderIn = 'Find in {source}' }
```

| Name | Text |
| --- | --- |
| `name` | Command palette |
| `button` | Search |
| `placeholder` | Search pages and actions |
| `placeholderIn` | Search in {source} |
| `placeholderInside` | Type to narrow the list |
| `recent` | Used last |
| `found` | Found |
| `notSearched` | Not searched yet |
| `searchHere` | Search "{text}" here |
| `onChoice` | Searches only when you choose it |
| `empty` | Nothing found |
| `emptyIn` | Nothing found in: |
| `searchingIn` | Still searching: |
| `searching` | Searching … |
| `failed` | {source} does not answer |
| `searchFailed` | The search does not answer (the one search of `-OnSearch`) |
| `retry` | Try again |
| `count` | {count} found |
| `all` | Show all |
| `allOf` | Show all {count} |
| `force` | Search for "{text}" |
| `expired` | These results are out of date. Please search again. |
| `details` | Details |
| `back` | Back |
| `cancel` | Cancel |
| `confirm` | Yes, go on |
| `move` | move |
| `choose` | choose |
| `newTab` | new tab |
| `close` | close |
| `tip` | Type to search everything, or only in: |
| `examples` | For example: |
| `copied` | "{text}" is in the clipboard. |
| `copyFailed` | The browser does not allow copying: {text} |
| `help` | Help |
| `helpSources` | What you can search |
| `helpShortcuts` | Shortcuts of this app, while the palette is closed |
| `helpKeys` | Keys in the palette |
| `helpMore` | More help |
| `namesMore` | {names} and {count} more |
| `then` | then |
| `keyOpen` | Open and close the palette |
| `keyMove` | Up and down the list |
| `keyChoose` | Choose |
| `keyNewTab` | Open in a new tab, the palette stays open |
| `keyNewTabClose` | Open in a new tab |
| `keyInto` | Into an entry, and back |
| `keyScroll` | Scroll the details |
| `keyClose` | Close the palette |
| `keyHelp` | This help, in the empty field |

`{source}`, `{count}`, `{names}` and `{text}` are filled in. Names of pages, entries and sources are yours and stay as they are.

## Keyboard and screen readers

| Keys | What they do |
| --- | --- |
| Ctrl+K, on a Mac Cmd+K | open and close |
| Arrow up, Arrow down | move through the list |
| Enter | choose |
| Ctrl+Enter, on a Mac Cmd+Enter | open a page in a new tab |
| ? in an empty field | open the help |
| Arrow right | open the entries of a group or a hit |
| Arrow left at the start of the text, or Backspace in an empty field | go back; holding Backspace stops at the empty field |
| Page down, Page up | scroll long details beside the list |
| Escape | close |

The focus stays in the text field. A screen reader hears the selected entry, its details, how many hits a source has and
when one does not answer. After closing, the focus is where it was.

On a phone the palette fills the width, and entries are at least 44 px high. The list shows no hints on keys there.
