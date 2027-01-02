---
title: Command palette showcase app
description: "PowerShellUniversal.Component.CommandPalette.Demo - the showcase app of the command palette module: an IT portal whose pages, servers, people, customers and tickets are found with Ctrl+K."
---

# Command palette showcase app

`PowerShellUniversal.Component.CommandPalette.Demo` is the showcase app of the [command palette module](index.md) as a module.
Install it, and an app needs one line.

```powershell
Install-PSResource -Name PowerShellUniversal.Component.CommandPalette.Demo   # installs the command palette and tour modules too
```

In the PowerShell Gallery: [PowerShellUniversal.Component.CommandPalette.Demo](https://www.powershellgallery.com/packages/PowerShellUniversal.Component.CommandPalette.Demo). PSU does not find the module? [Install it for all users](../getting-started.md#install).

App content (admin console > Apps > create, or a script):

```powershell
New-UDCommandPaletteShowcase
```

The app is a small IT portal. All data is invented, and nothing is restarted. Press Ctrl+K, or Cmd+K on a Mac.

## One search, four systems and a slow one

Type `web`. Servers, customers and tickets answer at once. **Archive** takes five seconds on purpose:
the bar below the list says that it still searches.

![The palette in the light theme: the search for web found servers, a customer and tickets at once, and the details of the selected server stand beside the list](../assets/commandpalette-showcase-search-light.png#only-light)
![The palette in the dark theme: the search for web found servers, a customer and tickets at once, and the details of the selected server stand beside the list](../assets/commandpalette-showcase-search-dark.png#only-dark)

## What can I do with this server?

The arrow key to the right opens the actions of a hit.

![The palette in the light theme: what can be done with a server: open it, copy its IP address or restart it](../assets/commandpalette-showcase-server-light.png#only-light)
![The palette in the dark theme: what can be done with a server: open it, copy its IP address or restart it](../assets/commandpalette-showcase-server-dark.png#only-dark)

**Restart all web servers** asks first:

![The palette in the light theme: the palette asks before it restarts two servers, and Cancel is selected](../assets/commandpalette-showcase-confirm-light.png#only-light)
![The palette in the dark theme: the palette asks before it restarts two servers, and Cancel is selected](../assets/commandpalette-showcase-confirm-dark.png#only-dark)

## Before you type

The palette offers what you used last, and the prefixes. `?` opens the help:

![The palette in the light theme: the open palette with what was used last, and the prefixes that search in one place only](../assets/commandpalette-showcase-start-light.png#only-light)
![The palette in the dark theme: the open palette with what was used last, and the prefixes that search in one place only](../assets/commandpalette-showcase-start-dark.png#only-dark)

## More to try

| Type | What comes up |
| --- | --- |
| `?` | the help: the keys, and what can be searched |
| `srv:web` | only servers |
| `cust:` | what can be searched here, with examples to click |
| `00:00:5E:00:53:12` | the server with this MAC address |
| `srv-app` | the first five of 40, and a page with all of them |
| `meyer` | a person, with a mail address to copy and a password to reset |
| `machines` | the page Servers, by another word for it |
| `dark` | the dark design |
| `newest` | an action that asks the API of GitHub |
| `old:meyer` | what a reader sees when a system does not answer |
| `shortcuts` | the keys that open a page while the palette is closed, such as G and then S |
| `tour` | a [tour](../tour/index.md) that the palette starts |

On the page Servers, click on the IP address 203.0.113.53: the palette opens with the three servers that share it.
