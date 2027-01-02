---
description: "Pages and actions of a PSU command palette: the app's pages with their roles, actions with a question before they run, groups, keys, entries from a .psd1 file, and what readers used last."
---

# Pages and actions

The browser searches pages and entries at once, without the server. A missing accent does no harm, and in a
typed word of five letters or more neither does one wrong, missing or extra letter: `srvers` finds Servers. Two swapped letters
count as two mistakes, which needs about ten letters. The hits of a [source](search.md) are what its script finds.

## The pages of the app

`-Pages` takes what `New-UDPage` returned, a list of your own, or a script block that returns one:

```powershell
New-UDCommandPalette -Id 'palette' -Pages $pages
New-UDCommandPalette -Id 'palette' -Pages @(@{ Name = 'Servers'; Url = '/servers' }, @{ Name = 'Wiki'; Url = 'https://wiki.example.com' })
```

A page brings its name, icon, description and role. One with a variable in its address, such as `/servers/:name`, is left
out: nobody could open it without the name. A page without a role, or with an empty one, is for everyone, as in PSU.

To add other words or keys to a page, give an entry with the same address:

```powershell
New-UDCommandPalette -Id 'palette' -Pages $pages -Items {
    New-UDCommandItem -Text 'Servers' -Href '/servers' -Keywords 'machines', 'hosts' -Shortcut 'g s'
}
```

What the entry leaves out stays as the page has it, also the role. Any other entry that opens the page does not know that role:
a second one with the address, one inside a group, one for `/servers?tab=2`, and a hit of a search. Give such an entry
a `-Role` of its own if not everyone may see it. PSU opens a page from `New-UDPage` only for its role in any case.

A page with another key that begins with `Rol` in place of `Role`, such as `Roles` or `Rolle`, is left out with a warning in PSU's log,
unless an entry with its address sets a `-Role`.

## Actions

--8<-- "examples/how-does-an-action-ask-before-it-runs.md"

- `-OnClick` runs on the server. `$EventData` has `Name`, `Text` and `Parent`, the entry it belongs to.
- `-ConfirmText` asks first. The answer **Cancel** is selected, so Enter alone does no harm.
- `-Href` opens a page of the app, or a web address in a new tab. Ctrl+Enter opens both in a new tab, and the palette
  stays open for the next one. `-CloseOnNewTab` of the palette closes it.
- `-CopyText` puts a text into the clipboard as it is, line breaks too, without the server.
- `-Items` makes a group: choosing it shows its entries.
- `-Section` is the heading. `-SectionOrder` of the palette sets the order of all headings.

An action can do what any script of the app can: open a modal, start a [tour](../tour/index.md), change the theme, call an API.

### Keys

`-Shortcut 'g s'` runs an entry when someone presses G and then S while the palette is closed. It does nothing in a
text field. On a group, the keys open the palette inside that group. The second key has to follow within 0.4 seconds;
`-ShortcutDelay 1000` of the palette gives readers a second. The [help](themes.md#the-help) lists all these keys.

### Entries in a loop

An entry keeps the values its script names as they are when the entry is made. So this works:

```powershell
foreach ($server in 'web01', 'web02') {
    New-UDCommandItem -Text "Restart $server" -OnClick { Restart-Computer -ComputerName $server }
}
```

Keep entries you use in several places as a list, `$items = @( New-UDCommandItem ... )`, not as a script block in a
variable. PSU 2026.3 cannot run such a block inside the app: it shows *Object reference not set to an instance of an
object*.

## Who sees what

```powershell
New-UDCommandItem -Text 'Delete old logs' -Role 'Administrator', 'Operator' -OnClick { Clear-OldLog }
```

`-Role` takes PSU's roles; any of them is enough. Without the role, the entry is not sent to the browser, not even its keywords. The
server also refuses to run its script. The role holds for the entries below it. A page brings the role of `New-UDPage`. PSU itself sends
the names of all pages of an app to each browser, also those a reader may not open.

An entry with a typing mistake, such as `Rolle` for `Role`, is left out with all below it, and PSU's log names it. So
nobody sees an entry because its role was misspelled.

## Entries from a file

An entry may be a hashtable with the parameters of `New-UDCommandItem`, so a `.psd1` file works:

```powershell
# links.psd1
@{
    Items = @(
        @{ Text = 'Manual'; Section = 'Help'; Href = 'https://manual.example.com'; Keywords = 'handbook' }
        @{ Text = 'Empty the cache'; Section = 'Actions'; Role = 'Operator'; OnClick = { Clear-AppCache } }
    )
}
```

```powershell
$links = (Import-PowerShellDataFile -LiteralPath "$Repository/links.psd1").Items
New-UDCommandPalette -Id 'palette' -Items $links
```

A script in such a file is code of the app. Let only those change the file who may change the app.

## One palette for several apps

Write the palette once, as a function in a module or a script of your repository, and call it in each app:

```powershell
# palette.ps1
function New-PortalPalette {
    param($Pages)
    New-UDCommandPalette -Id 'palette' -Pages $Pages -Sources @(
        New-UDCommandSource -Name 'Servers' -Prefix 'srv' -OnSearch { Find-Server -Text $EventData.Search -First $EventData.PageSize }
    ) -Items { New-UDCommandItem -Text 'Orders' -Section 'Other apps' -Href 'https://portal.example.com/orders' }
}
```

```powershell
# each app
. "$Repository/palette.ps1"
New-UDApp -Title 'Servers' -Pages $pages -HeaderContent { New-PortalPalette -Pages $pages }
```

`Find-Server` stands for a command of yours that returns entries. The palettes of all apps in one PSU process share the
[places for searches](load.md#how-many-searches-run-at-once).

## Used last

When the palette opens, the five entries a reader used last stand first. `-MaxRecent` changes the number, and
`-NoRecent` switches it off. They are kept in the reader's browser, apart for each signed-in user:

- of an app's own entry only its name, also when it needs a role, so one that is gone today does not come back;
- of a hit with an address its text, address and icon, for signed-in readers only;
- nothing of a hit with a script, a `-ConfirmText` or a `-Role`, its own or its source's.

The list stays in the browser after the reader signs out. If names or addresses of your hits must not stay there, use `-NoRecent`.
It also deletes an older list when the same reader opens the app again.

## Open it from a script

```powershell
New-UDButton -Text 'Search' -OnClick { Show-UDCommandPalette -Id 'palette' }
New-UDButton -Text 'Find a server' -OnClick { Show-UDCommandPalette -Id 'palette' -Search 'srv:' }   # starts with this text
```

A table can hand over a value, here an IP address that several servers may share:

```powershell
New-UDTableColumn -Property 'Ip' -Title 'IP address' -Render {
    $ip = $EventData.Ip
    New-UDLink -Text $ip -OnClick { Show-UDCommandPalette -Id 'palette' -Search "srv:$ip" }
}
```

`Hide-UDCommandPalette` closes it. `Get-UDElement -Id 'palette'` returns `id`, `open` and `query`.
