function New-UDCommandPalette {
    <#
    .SYNOPSIS
        A command palette: one shortcut opens a window that finds pages, runs actions and searches on the server.
    .DESCRIPTION
        Put one into the app's header, so it is there on each page. It shows a button; Ctrl+K (Cmd+K on a Mac) opens it too.
        The browser searches pages and entries at once. The sources search on the server, each on its own.
        Get-UDElement returns id, open and query.
    .PARAMETER Id
        The palette's name: for Show-UDCommandPalette, and what the browser remembers the last used entries by.
    .PARAMETER Items
        The app's own entries from New-UDCommandItem, or hashtables with its parameters, such as from a .psd1 file, or a
        script block that returns them. An entry with the address of a page adds to that page, such as its -Keywords.
        Other entries, and hits of a search, do not take over the role of the page they open: give them a -Role if not everyone may see them.
    .PARAMETER Pages
        The app's pages: the variable with what New-UDPage returned, your own list with Name and Url, or a script block. Pages
        bring their role. Pages with a variable in their address are left out.
    .PARAMETER OnSearch
        Searches on the server, with one source. $EventData has Search, Page and PageSize. It returns entries from
        New-UDCommandItem, or Out-UDCommandData with the total.
    .PARAMETER Sources
        Searches on the server, with several sources from New-UDCommandSource, in place of -OnSearch. Made for up to 20.
    .PARAMETER SectionOrder
        The order of the headings. Those not named follow: pages and entries first, then the sources as they are given.
    .PARAMETER EmptySources
        How the palette shows the sources that found nothing. Summary, the default: their names in a bar below the list.
        Headings: each has its heading in the list, for a few sources. Hidden: not at all. A source that does not answer
        always says so.
    .PARAMETER SearchingSources
        How the palette shows the sources that still search, with the values of -EmptySources. Hidden: a reader can take a slow
        source for one that found nothing.
    .PARAMETER PrefixOnly
        Asks no source until the reader typed its prefix or chose it.
    .PARAMETER MinSearchLength
        How many characters start a search while typing: 3 without it. With fewer, Enter starts it.
    .PARAMETER SearchDelay
        How long the reader has to pause before a search starts, in milliseconds: 200 without it.
    .PARAMETER SearchTimeout
        After how many seconds the palette says that a source does not answer: 10 without it. Invoke-RestMethod and
        Invoke-WebRequest in a search script give up when a server sends nothing for the same time, unless they name their own limits.
    .PARAMETER MaxConcurrentSearches
        How many searches run at once, for all readers and all palettes together: 8 without it. PSU runs 25 scripts at once in
        one environment, for all its apps. More searches wait in the browser.
    .PARAMETER MaxSearchesPerSource
        How many of them may be for one source: 4 without it.
    .PARAMETER NoThreadIncrease
        Leaves the thread pool of PSU's process as it is. Without this switch the first search raises the number of threads .NET
        starts at once by -MaxConcurrentSearches, for the whole process and until it ends.
    .PARAMETER DetailsPosition
        Where -Details of an entry stand: Right of the list, or Inline below the selected entry. In a narrow window always below.
    .PARAMETER MaxRecent
        How many of the last used entries to show: 5 without it.
    .PARAMETER Shortcut
        The keys that open it: Mod+K without it. Mod is Cmd on a Mac and Ctrl elsewhere.
    .PARAMETER ShortcutDelay
        How long the reader may take between two keys of an entry's -Shortcut, such as 'g s', in milliseconds: 400 without it.
    .PARAMETER HelpGroupSize
        A part of the help with more entries than this is one line that opens them: 8 without it.
    .PARAMETER NoButton
        Shows no button.
    .PARAMETER NoShortcut
        No keys open it.
    .PARAMETER NoRecent
        Remembers and shows no last used entries.
    .PARAMETER NoHints
        Shows no hints on how to search and which keys there are, and no button Help.
    .PARAMETER NoHelp
        Turns off the help, which ? in the empty field opens: what the reader can search, the keys, and the entries with -InHelp.
    .PARAMETER CloseOnNewTab
        Ctrl+Enter (Cmd+Enter on a Mac) closes the palette too. Without it the palette stays open for the next entry.
    .PARAMETER NoAnimation
        Opens and closes at once.
    .PARAMETER Width
        The window's width, such as 800 or '60vw'.
    .PARAMETER Height
        The list's greatest height, such as 500 or '60vh'.
    .PARAMETER Options
        More options in kbar's own names, such as @{ disableDocumentLock = $true }.
    .PARAMETER Labels
        Texts to replace, by name. The page Look and texts of the documentation lists them.
    .PARAMETER Locale
        The language of its own texts, such as de-DE. Default: the browser's.
    .PARAMETER ClassName
        CSS class of the button's element and of the window. Tokens set on that class change this palette.
    .PARAMETER Style
        CSS of the button's element. The window takes its tokens, such as @{ '--psu-commandpalette-accent' = 'teal' }.
    .EXAMPLE
        New-UDCommandPalette -Id 'palette' -Pages $pages -Items {
            New-UDCommandItem -Text 'Dark design' -Section 'Design' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant dark }
        }
    .EXAMPLE
        New-UDCommandPalette -Id 'palette' -OnSearch {
            Get-Service -Name "*$([WildcardPattern]::Escape($EventData.Search))*" | Select-Object -First 10 |
                ForEach-Object { New-UDCommandItem -Text $_.Name -Description $_.Status -OnClick { Show-UDToast -Message "You chose $($EventData.Name)" } }
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'OneSource')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][ValidateNotNullOrEmpty()][string]$Id,
        [Parameter(Position = 1)][object]$Items,
        [object]$Pages,
        [Parameter(ParameterSetName = 'OneSource')][Endpoint]$OnSearch,
        [Parameter(Mandatory, ParameterSetName = 'Sources')][object[]]$Sources,
        [string[]]$SectionOrder,
        [ValidateSet('Summary', 'Headings', 'Hidden')][string]$EmptySources,
        [ValidateSet('Summary', 'Headings', 'Hidden')][string]$SearchingSources,
        [switch]$PrefixOnly,
        [ValidateRange(1, 100)][int]$MinSearchLength,
        [ValidateRange(0, 10000)][int]$SearchDelay,
        [ValidateRange(1, 3600)][int]$SearchTimeout = 10,
        [ValidateRange(1, 1000)][int]$MaxConcurrentSearches = 8,
        [ValidateRange(1, 1000)][int]$MaxSearchesPerSource = 4,
        [switch]$NoThreadIncrease,
        [ValidateSet('Right', 'Inline')][string]$DetailsPosition,
        [ValidateRange(1, 50)][int]$MaxRecent,
        [ValidateNotNullOrEmpty()][string]$Shortcut,
        [ValidateRange(100, 10000)][int]$ShortcutDelay,
        [ValidateRange(1, 1000)][int]$HelpGroupSize,
        [switch]$NoButton,
        [switch]$NoShortcut,
        [switch]$NoRecent,
        [switch]$NoHints,
        [switch]$NoHelp,
        [switch]$CloseOnNewTab,
        [switch]$NoAnimation,
        [object]$Width,
        [object]$Height,
        [hashtable]$Options,
        [System.Collections.IDictionary]$Labels,
        [string]$Locale,
        [string]$ClassName,
        [hashtable]$Style
    )

    if (-not $Script:AssetId) { throw 'PowerShellUniversal.Component.CommandPalette: the JavaScript bundle (index.<hash>.bundle.js) was not found next to the module.' }
    Assert-UDCommandOption -Options $Options

    $caller = $PSCmdlet.SessionState.PSVariable
    $roles = @($caller.GetValue('Roles') | Where-Object { $_ })
    $component = @{ assetId = $Script:AssetId; isPlugin = $true; type = 'ud-commandpalette'; id = $Id; searchTimeout = $SearchTimeout; user = [string]$caller.GetValue('User') }
    foreach ($name in 'PrefixOnly', 'NoButton', 'NoShortcut', 'NoRecent', 'NoHints', 'NoHelp', 'CloseOnNewTab', 'NoAnimation') { $component[(ConvertTo-PSUComponentPropName $name)] = [bool]$PSBoundParameters[$name] }
    # only what the app set, so the component's own defaults stay
    foreach ($name in 'SectionOrder', 'EmptySources', 'SearchingSources', 'MinSearchLength', 'SearchDelay', 'DetailsPosition', 'MaxRecent', 'Shortcut', 'ShortcutDelay', 'HelpGroupSize', 'Width', 'Height', 'Options', 'Labels', 'Locale', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $component[(ConvertTo-PSUComponentPropName $name)] = $PSBoundParameters[$name] }
    }

    $entries = Merge-UDCommandItem -Page (ConvertTo-UDCommandPageItem -InputObject $Pages -Section 'Pages') -Item (Get-UDCommandItem -InputObject $Items -Cmdlet $PSCmdlet)
    $component.items = Select-UDCommandItem -Item $entries -Roles $roles
    Register-UDCommandItem -Component $component -Item $component.items

    if ($OnSearch) { 
        $one = New-UDCommandSource -Name 'Found' -OnSearch $OnSearch
        # the variables of the app's script, not of this one
        $one.variables = Get-UDCommandVariable -Script ([string]$OnSearch.GetScriptBlock()) -Cmdlet $PSCmdlet
        $Sources = @($one)
        $component.oneSource = $true
    }
    $setting = @{ Key = '{0}/{1}' -f $caller.GetValue('DashboardName'), $Id; MaxConcurrentSearches = $MaxConcurrentSearches; MaxSearchesPerSource = $MaxSearchesPerSource; SearchTimeout = $SearchTimeout; NoThreadIncrease = [bool]$NoThreadIncrease }
    $component.sources = Resolve-UDCommandSource -Component $component -Source @($Sources | Where-Object { $_ }) -Setting $setting -Roles $roles
    if ($component.sources.Count) {
        $component.onRun = New-UDCommandRunEndpoint -Key $setting.Key
        Register-UDCommandEndpoint -UdCommandScript $component.onRun -UdCommandId "$Id-onRun" -UdCommandCaller $PSCmdlet
    }
    $component
}
