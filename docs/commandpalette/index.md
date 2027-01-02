---
title: Command palette
hide:
  - toc
description: "New-UDCommandPalette - one search for a whole PSU app: Ctrl+K opens pages, runs actions and searches servers, people and tickets on the server, in several systems at once."
---

# Command palette

`New-UDCommandPalette` gives an app one search for everything. Ctrl+K opens a window that leads to pages, runs
actions and searches on the server, in several systems at once. It is built on [kbar](https://github.com/timc1/kbar).

<figure class="psu-film" markdown>
<video class="only-light" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/commandpalette-light.webp" aria-label="Film: a helpdesk finds servers, people, customers and tickets from any page" aria-describedby="film-palette">
<source src="../assets/films/commandpalette-light.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<video class="only-dark" controls muted playsinline preload="none" width="1440" height="900" poster="../assets/films/commandpalette-dark.webp" aria-label="Film: a helpdesk finds servers, people, customers and tickets from any page" aria-describedby="film-palette">
<source src="../assets/films/commandpalette-dark.webm" type="video/webm">
Your browser cannot play this film. The caption below says what it shows.
</video>
<figcaption id="film-palette">Film without sound: a command adds a search to an app. In the app, Ctrl+K opens the palette. Three letters find servers, people, a customer and tickets at once, while a slow archive still searches. A hit leads to the page of its server. A ticket opens in a modal, and a button there takes it. The key ? shows what can be searched and all keys, and g then s leads to the servers. A click on an IP address finds the three servers that share it. At the end the palette changes the design and starts a tour. The whole app: <a href="https://github.com/eizedev/powershell-universal-components/blob/HEAD/examples/helpdesk.ps1">helpdesk.ps1</a>.</figcaption>
</figure>

![The command palette in the light theme: the search for web found two servers, a customer and two tickets; beside the list stand the details of the selected server](../assets/commandpalette-showcase-search-light.png#only-light)
![The command palette in the dark theme: the search for web found two servers, a customer and two tickets; beside the list stand the details of the selected server](../assets/commandpalette-showcase-search-dark.png#only-dark)

- The app's [pages](entries.md#the-pages-of-the-app) are in it without a list of your own, with their roles.
- [Actions](entries.md#actions) run your script, and ask first where you want that.
- [Searches on the server](search.md) ask each system on its own. A slow one does not hold up the others.
- A prefix such as `srv:` searches in one place only.
- What a reader used last stands first when the palette opens.
- `?` opens a [help](themes.md#the-help): the keys, and what can be searched and how.
- It works with the keyboard alone, in light and dark, and on a phone.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette
```

Required versions of PowerShell Universal and PowerShell: [Compatibility](../compatibility.md).

In the PowerShell Gallery: [PowerShellUniversal.Component.CommandPalette](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette). PSU does not find the module? [Install it for all users](../getting-started.md#install).

[Try it live](../try.md#command-palette){ .md-button }

## How does someone find a page without the menu?

--8<-- "examples/how-does-someone-find-a-page-without-the-menu.md"

In an app, the palette belongs into the header, so it is there on each page. `$pages` is what `New-UDPage`
returned:

```powershell
$pages = @(
    New-UDPage -Name 'Servers' -Url '/servers' -Content { }
    New-UDPage -Name 'Reports' -Url '/reports' -Role 'Management' -Content { }
)
New-UDApp -Title 'Portal' -Pages $pages -HeaderContent {
    New-UDCommandPalette -Id 'palette' -Pages $pages
}
```

## Palette, or something else?

| You want to | Use |
| --- | --- |
| reach pages, actions and data from anywhere in the app | `New-UDCommandPalette` |
| choose a value in a form | PSU's [autocomplete](https://docs.devolutions.net/powershell-universal/apps/components/inputs/autocomplete) |
| filter the rows of a table | the search of PSU's [table](https://docs.devolutions.net/powershell-universal/apps/components/data-display/table) |
| show a new reader where things are | [`New-UDTour`](../tour/index.md), which an action of the palette can start |

The palette does not replace the menu: a reader who does not know what there is still needs one.

## The palette finds nothing, or does not open?

- **Ctrl+K does nothing:** the palette is not on this page. Put it into `-HeaderContent` of `New-UDApp`.
- **No pages:** the header sees `$pages` only when its script names the variable, as above.
- **A source does not answer:** the palette says so at its heading. PSU's system log names the source and the error,
  starting with `Command palette:`.
- **Hits come late:** [Many readers and slow systems](load.md).
- **An entry is missing:** the reader lacks its `-Role`, or the log names a key that `New-UDCommandItem` does not know.

## Where to read on

| Page | What it covers |
| --- | --- |
| [Pages and actions](entries.md) | the app's pages, actions, questions, groups, keys, roles, entries from a file |
| [Search on the server](search.md) | sources, prefixes, details, actions of a hit, all hits on a page, security |
| [Many readers and slow systems](load.md) | what a search costs, limits, PSU's limit for scripts, containers |
| [Look and texts](themes.md) | what you can switch off, the `--psu-commandpalette-*` properties, languages, keyboard |
| [Showcase app](demo.md) | an IT portal with servers, people, customers and tickets |
| [Commands and parameters](reference.md) | every parameter, from the help |
