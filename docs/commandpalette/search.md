---
description: "Search on the server from a PSU command palette: several sources at once, prefixes, details beside the list, actions of a hit, a page with all hits, and how to keep searches safe."
---

# Search on the server

A source is one place to search in, such as the servers, a directory or a ticket system. Its script gets what the reader typed
and returns entries.

## How does one search find servers, people and tickets?

--8<-- "examples/how-does-one-search-find-servers-people-and-tickets.md"

Each source runs on its own, and its hits appear when they are ready. The tickets here take two seconds: a
small wheel turns at their heading, and nothing else waits. The selection stays where it is while hits arrive.

With a single search, `-OnSearch` of the palette is enough:

```powershell
New-UDCommandPalette -Id 'palette' -OnSearch {
    Get-Service -Name "*$([WildcardPattern]::Escape($EventData.Search))*" | Select-Object -First $EventData.PageSize |
        ForEach-Object { New-UDCommandItem -Text $_.Name -Description $_.Status }
}
```

## What a search script gets and returns

`$EventData` has `Search`, the text, and `PageSize`, how many hits to show (10, or the source's `-PageSize`). `Page` is always 0. The script
returns entries from `New-UDCommandItem`, the best first. They take everything an [action](entries.md#actions) takes:
`-Href`, `-OnClick`, `-Items`, `-Role`, `-ConfirmText`.

Search what readers type: a name, but also an IP or a MAC address, a phone number, a customer number.

```powershell
$hits = $servers | Where-Object { "$($_.Name) $($_.Ip) $($_.Mac)" -like "*$([WildcardPattern]::Escape($EventData.Search))*" }
```

### Say what can be found

`-Description` says by what this source finds something, and `-Examples` shows texts that work:

```powershell
New-UDCommandSource -Name 'Customers' -Prefix 'cust' -Description 'By name, number, city or contact' -Examples 'Webster', 'C-1003' -OnSearch { }
```

A reader who types `cust:` sees both below the field, and a click on an example searches for it. The
[help](themes.md#the-help) shows the description too.

### Details

`-Details` shows fields of the selected entry beside the list, such as the owner and the site of a server. You
decide which. `-DetailsPosition Inline` shows them below the entry instead; in a narrow window they always stand there.

### All hits

To say how many hits there are, and to link a page with all of them, end the script with `Out-UDCommandData`:

```powershell
$hits | Select-Object -First $EventData.PageSize | ForEach-Object { New-UDCommandItem -Text $_.Name -Href "/servers/$($_.Name)" } |
    Out-UDCommandData -TotalCount $hits.Count -Href "/servers?search=$([uri]::EscapeDataString($EventData.Search))"
```

On that page, `$Query['search']` has the text.

### Actions of a hit

A hit with `-Items` opens its own list, such as Open, Copy the address and Restart. The arrow key to the right opens it, the
one to the left goes back. A hit's script belongs to its search: after a new search, or an hour later, it no longer runs, and the
palette asks the reader to search again.

## When does a search start?

- After **3 characters** and a pause of 0.2 seconds. `-MinSearchLength` and `-SearchDelay` change that.
- With fewer characters, the list offers **Search for "ab"**, and Enter starts it. When the name or a keyword of a page or an action begins with these characters, Enter takes that.
- With a **prefix**: `srv:web` asks only the source with `-Prefix 'srv'`. A colon after other text, as in a MAC address, is part of the
  text.
- A source with `-PrefixOnly` is asked only after its prefix, or when the reader chooses it from the list, where
  it stands below the hits under **Not searched yet**. Use it for a source that is
  slow or costs money. On the palette, the switch holds for all sources.
- These settings are for the palette in the browser. Someone who calls the search from their own script can send any text, so check in the
  search script what must not happen.

## When a source finds nothing

A bar below the list names the sources that still search and those that found nothing. It stays in sight while the list
scrolls. Two parameters of the palette change that, each on its own: `-SearchingSources` for those that still search, and
`-EmptySources` for those that found nothing. Both take these values:

| Value | What readers see | Good for |
| --- | --- | --- |
| `Summary` (default) | the names in the bar | most apps |
| `Headings` | each source with its heading in the list, beside it a small wheel or **Nothing found** | two or three sources |
| `Hidden` | nothing about them | readers who need not know where was searched |

A source that does not answer says so with each value. With `-SearchingSources Hidden`, a reader can take a slow source for one
that found nothing. When there is no hit yet, the palette still says **Searching …**.

## When a source fails

The palette says so at the heading of that source, and offers **Try again**. The reader does not see the error; PSU's log
has it. After `-SearchTimeout` seconds (10) the palette says that the source does not answer.
`Invoke-RestMethod` and `Invoke-WebRequest` in a search script give up when the server sends nothing for the same time. Give other commands a
limit of their own, because [a script that never ends keeps its place](load.md#a-script-that-never-ends).

## Security

- **The text comes from the reader.** Never put it into a query or a command as it is. Use parameters for SQL,
  `[uri]::EscapeDataString()` for an address and `[WildcardPattern]::Escape()` for `-like`. In an LDAP filter, escape
  `\`, `*`, `(` and `)`.
- **Return only what this reader may see.** `-Role` on a source or a hit keeps it from others, on the server. Finer rules go into the
  search script: `$User` and `$Roles` are there. Filter before you count: a total of hits tells how many there are. When `-Role` hides one of the returned hits,
  or there is none, the palette leaves out the total and the link to all hits. This tells a reader that hidden hits match too.
  Where that matters, leave them out in the script.
- **The browser shows texts as text.** HTML from your data does not run. An address other than `http`, `https` or a page of the app opens nothing.
- **A hit's script stays on the server.** The browser gets a number, which works only for the same user in the window that searched. Its `-Role` is checked again on the click.
- **The role of a hit and the role of a page are two things.** A hit does not take over the role of the page it opens, and its own role does not protect that page. Give the page its own `-Role`, and check values in the script that does the work.
