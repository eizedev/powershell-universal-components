function Save-UDCommandHit {
    <#
    .SYNOPSIS
        Keeps the scripts of the hits a window shows, in place of those of the same source before.
    .DESCRIPTION
        Registering each hit's script with PSU is not reliable: with several searches at once PSU loses some of them. So
        the browser gets a number in place of a script, and Invoke-UDCommandPaletteRequest runs the one the reader chose.
        The number belongs to the window and the search. After a new search, or an hour later, it opens nothing.
    .PARAMETER Window
        The window, with the app and the palette.
    .PARAMETER Source
        The source's name.
    .PARAMETER Item
        The hits, as New-UDCommandItem returns them. Their scripts are replaced by run.
    .EXAMPLE
        Save-UDCommandHit -Window $window -Source 'Servers' -Item $items
    .OUTPUTS
        System.Int32: how many scripts had no room.
    #>
    [CmdletBinding()]
    [OutputType([int])]
    param([Parameter(Mandatory)][string]$Window, [Parameter(Mandatory)][AllowEmptyString()][string]$Source, [Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Item)
    $search = [guid]::NewGuid().ToString('N')
    $scripts = [System.Collections.Generic.List[hashtable]]::new()
    $open = [System.Collections.Generic.Queue[object]]::new()
    foreach ($one in $Item) { $open.Enqueue(@($one, $null)) }
    while ($open.Count) {
        $one, $parent = $open.Dequeue()
        if ($one.onClick) {
            $one.run = '{0}:{1}' -f $search, $scripts.Count
            $scripts.Add(@{ Script = [string]$one.onClick.GetScriptBlock(); Variables = $one.variables; Role = @($one.within); Event = Get-UDCommandEvent -Item $one -Parent $parent })
        }
        # the browser does not remember what needs a role
        if ($one.within) { $one.restricted = $true }
        foreach ($name in 'onClick', 'variables', 'within', 'part') { $one.Remove($name) }
        foreach ($child in $one.items) { $open.Enqueue(@($child, $one)) }
    }
    $max = $Script:MaxWindowScripts
    $left = Use-UDCommandState {
        param($State, $Window, $Source, $Search, $Scripts, $Max, $MaxWindows)
        $now = [datetime]::UtcNow
        $windows = $State.Windows
        # a closed window tells nobody, so the old ones go here
        foreach ($key in @($windows.PSBase.Keys)) { if ($windows[$key].Used -lt $now.AddHours(-1)) { $windows.Remove($key) } }
        while ($windows.Count -ge $MaxWindows -and -not $windows.ContainsKey($Window)) {
            $windows.Remove(($windows.GetEnumerator() | Sort-Object { $_.Value.Used } | Select-Object -First 1).Key)
        }
        if (-not $windows.ContainsKey($Window)) { $windows[$Window] = @{ Used = $now; Sources = @{} } }
        $windows[$Window].Used = $now
        $sources = $windows[$Window].Sources
        $sources.Remove($Source)
        foreach ($key in @($sources.PSBase.Keys)) { if ($sources[$key].Saved -lt $now.AddHours(-1)) { $sources.Remove($key) } }
        $others = 0
        foreach ($one in $sources.PSBase.Values) { $others += $one.Scripts.Count }
        $room = [Math]::Max(0, $Max - $others)
        $left = [Math]::Max(0, $Scripts.Count - $room)
        if ($left) { $Scripts.RemoveRange($room, $left) }
        $sources[$Source] = @{ Search = $Search; Scripts = $Scripts; Saved = $now }
        $left
    } $Window $Source $search $scripts $max $Script:MaxWindows
    [int]$left
}
