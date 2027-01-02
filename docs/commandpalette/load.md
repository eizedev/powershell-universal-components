---
description: "Many readers and slow systems in a PSU command palette: what a search costs, how many run at once, scripts that never end, large data, PSU's limit for scripts and what raising it costs, containers."
---

# Many readers and slow systems

Pages and actions are searched in the reader's browser and cost the server nothing. This page is about
[searches on the server](search.md).

## What a search costs

Each source is one script run per search. A palette with five sources runs five scripts when a reader pauses. PSU runs at most
25 scripts at once in an environment, for all its apps together, unless you [raise that](#raise-psus-limit).

Measured on a small server with four cores and PSU 2026.3.6:

| What | Result |
| --- | --- |
| one search without work in its script | about 30 ms |
| of that, this module | about 10 ms |
| such searches per second, all readers together | about 80 |
| 1,100 searches one after another | no lasting growth in memory |

So the time a reader waits is nearly always the time your system takes. Ask an index or a database, not a script
that reads 20,000 objects each time.

## How many searches run at once

The palette keeps PSU free for the other apps:

- At most **8 searches** run at once, for all readers and palettes of one PSU process: `-MaxConcurrentSearches`.
- At most **4 of one source**: `-MaxSearchesPerSource`.
- Sources that take over a second share half of these places, and a quarter while quick ones have to wait.
- A source that has not answered since PSU started gets one place until its first answer.
- The last quarter of the places, two of eight, is for sources that have none yet.
- One reader has no limit of their own. Someone who calls the searches from their own script, past the palette, can take all places.
- A search that finds no free place waits in the browser and tries again. The reader sees the loading wheel. After six times `-SearchTimeout`, a minute, the source says that it does not answer.
- When a reader types on, a search that has not started yet is dropped.
- The palettes of all apps in the same PSU process share these places.

With the limits above, 30 readers who searched a system that takes two seconds, all at the same moment, waited 10 seconds
as the median and about 23 at most. And 10 readers searched 20 sources each, three of which take five seconds:

| | the 17 quick sources had answered after |
| --- | --- |
| all readers within 10 seconds | 1 second (median), without the slow ones half a second |
| all at the same moment, 200 searches | 5 to 8 seconds (median), without the slow ones 3 to 5 |

Readers hardly ever type at the same moment. If yours do, use fewer sources, make the systems quicker or raise the limits.

Raise `-MaxConcurrentSearches` only together with PSU's limit, and leave at least a third of it to the other scripts:

```powershell
New-UDCommandPalette -Id 'palette' -Sources $sources -MaxConcurrentSearches 30 -MaxSearchesPerSource 10   # PSU runs 50 scripts
```

With several palettes in one PSU process, give them the same numbers. Several PSU servers each count for themselves.

## The threads of PSU's process

A script needs a thread of .NET. .NET starts as many at once as the server has processor cores; each further one comes a little later.
With four cores, four searches that wait for a slow system would hold up the fifth, and the pages of other apps too.

So the first search raises the number .NET starts at once by `-MaxConcurrentSearches`, 8 without a setting. This changes the
whole PSU process, all its apps included. It is no setting of PSU and is written nowhere: after a restart of PSU it is
gone, until the next search. A thread that waits costs a little memory and no computing power.

`-NoThreadIncrease` leaves the number alone. Use it when you set the number yourself. With .NET 10 and later
the environment variable [`DOTNET_ThreadPool_ForceMinWorkerThreads`](https://learn.microsoft.com/en-us/dotnet/core/runtime-config/threading)
of PSU's process does it. Its value is hexadecimal: `10` means 16 threads. With several palettes, set it on
each: the first one without the switch raises the number for all.

This is not PSU's limit of 25 scripts. [That one](#raise-psus-limit) stays as it is.

## A script that never ends

PowerShell cannot stop a script safely from outside. So a search that hangs keeps its place until it ends. The other sources go on with the places that
are left, slow ones too. With the limits above, four sources have to hang at the same time before all places can be taken. Then searches
rest until one of them ends or PSU restarts. Pages and actions are still found. PSU's log names it: `a search of ... still runs after 10
seconds and keeps its place`.

Give each call in a search script its own time limit:

| Call | Time limit |
| --- | --- |
| `Invoke-RestMethod`, `Invoke-WebRequest` | `-SearchTimeout` of the palette, or your own `-TimeoutSec` (connection) and `-OperationTimeoutSeconds` (a pause in the answer) |
| `Invoke-Sqlcmd` | `-QueryTimeout 8 -ConnectionTimeout 3` |
| a search with .NET's `DirectorySearcher` | its `ClientTimeout` and `ServerTimeLimit` |
| a command without one | read its data beforehand, as below |

## Large data

Return only what the palette shows: 10 hits, and the total with [`Out-UDCommandData`](search.md#all-hits). A database with an index finds them
best. Data from a slow system is loaded beforehand, once for all readers, and the search looks through the memory:

```powershell
# in the app's script, before New-UDApp
New-UDEndpoint -Schedule (New-UDEndpointSchedule -Every 10 -Minute) -Endpoint {
    $Cache:Assets = Get-Asset | Select-Object Name, Owner, @{ n = 'Find'; e = { "$($_.Name) $($_.Ip) $($_.Mac)" } }
} | Out-Null

# the search
New-UDCommandSource -Name 'Assets' -OnSearch {
    $hits = foreach ($asset in $Cache:Assets) { if ($asset.Find.Contains($EventData.Search, 'OrdinalIgnoreCase')) { $asset } }
    $hits | Select-Object -First $EventData.PageSize | ForEach-Object { New-UDCommandItem -Text $_.Name -Description $_.Owner } |
        Out-UDCommandData -TotalCount @($hits).Count
}
```

With 20,000 assets this search took 0.05 seconds on the server above. `Where-Object` in place of the `foreach` took
0.5 to 0.7 seconds. `Get-PSUCache` works too, but it unpacks all objects for each search, which alone took 0.4 seconds.

## Raise PSU's limit

The limit belongs to the environment your app runs in. Without a setting of your own that is `Integrated`. In the admin console: **Environments**,
then the environment, **Maximum Runspace Count**. Or in `environments.ps1`:

```powershell
New-PSUEnvironment -Name 'Integrated' -Path 'none' -MaxRunspaces 50
```

If the file already has a line for this environment, add `-MaxRunspaces` to that line. All parameters:
[New-PSUEnvironment](https://docs.devolutions.net/powershell-universal/powershell-commands/new-psuenvironment).

What it changes, measured in a container with four cores, with 40 scripts that each wait 20 seconds for another system:

| | 25 scripts (default) | 100 scripts |
| --- | --- | --- |
| a page of another app in the meantime | answers after up to 5 seconds | answers after 20 to 40 ms |
| memory of PSU before | about 650 MB | about 680 MB |
| memory of PSU after the load | about 830 MB | about 910 MB |

- **Memory:** each script that runs at once needs a runspace with the modules it loads, and PSU keeps it. Here that was about 3 MB each. With
  large modules, such as those for Active Directory or Microsoft 365, it is far more: measure yours.
- **Processor:** the limit adds no computing power. It helps when scripts wait for other systems. When they compute, more at once make
  each one slower.
- **Other systems:** your database or directory gets more requests at once. Check what it allows.
- **Not at once:** apart from the places of the palette, PSU's process starts new threads one by one, so a sudden rush still takes some seconds.

Go up in steps, such as 50, and watch PSU. It warns in the admin console when more than 80 % of the limit is in
use for 30 seconds.

## In a container

- Give the container the memory from above plus reserve. When it reaches its limit, the system ends PSU, and with it all apps.
- PSU sees the cores the container may use. With one core, keep the limits as they are.
- With several containers behind a load balancer, each has its own 8 places. A reader has to stay on the same one, as PSU's apps need anyway.
  After a move to another container, a hit says that it is out of date, and a new search helps.
- After a restart each source has one place until its first answer. That takes one search.
