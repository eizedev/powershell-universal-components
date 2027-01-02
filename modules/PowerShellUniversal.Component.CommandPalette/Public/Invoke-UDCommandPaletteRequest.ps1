function Invoke-UDCommandPaletteRequest {
    <#
    .SYNOPSIS
        Does the server part of a command palette. New-UDCommandPalette calls it; an app does not need it.
    .DESCRIPTION
        PSU runs the scripts of a component in runspaces of their own, which see only exported commands.
        With -Search it runs the search of a source when a place is free, and returns what the browser shows.
        With -Run it returns the script of a hit, when the reader's window shows that hit and they may run it.
    .PARAMETER Key
        The app and the palette.
    .PARAMETER Source
        The source's name.
    .PARAMETER Window
        PSU's $ConnectionId of the reader's window, with $User.
    .PARAMETER Roles
        The reader's roles.
    .PARAMETER Search
        The search script of the source.
    .PARAMETER MaxConcurrentSearches
        How many searches may run at once, for all sources and readers.
    .PARAMETER MaxSearchesPerSource
        How many of them may be for one source.
    .PARAMETER SearchTimeout
        After how many seconds a search is late.
    .PARAMETER PageSize
        How many hits to return.
    .PARAMETER NoThreadIncrease
        Leaves the thread pool of PSU's process as it is.
    .PARAMETER Run
        The number of the chosen hit.
    .EXAMPLE
        Invoke-UDCommandPaletteRequest -Key 'Portal/palette' -Source 'Servers' -Window $ConnectionId -Roles $Roles -Run $EventData.run
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding(DefaultParameterSetName = 'Run')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][string]$Key,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Source,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Window,
        [AllowNull()][AllowEmptyCollection()][string[]]$Roles,
        [Parameter(Mandatory, ParameterSetName = 'Search')][scriptblock]$Search,
        [Parameter(Mandatory, ParameterSetName = 'Search')][int]$MaxConcurrentSearches,
        [Parameter(Mandatory, ParameterSetName = 'Search')][int]$MaxSearchesPerSource,
        [Parameter(Mandatory, ParameterSetName = 'Search')][int]$SearchTimeout,
        [Parameter(Mandatory, ParameterSetName = 'Search')][int]$PageSize,
        [Parameter(ParameterSetName = 'Search')][switch]$NoThreadIncrease,
        [Parameter(Mandatory, ParameterSetName = 'Run')][AllowEmptyString()][string]$Run
    )
    $shown = '{0}/{1}' -f $Window, $Key
    if ($PSCmdlet.ParameterSetName -eq 'Run') { return Get-UDCommandHit -Window $shown -Source $Source -Run $Run -Roles $Roles }

    $name = '{0}/{1}' -f $Key, $Source
    $place = Enter-UDCommandSearch -Source $name -MaxConcurrentSearches $MaxConcurrentSearches -MaxPerSource $MaxSearchesPerSource -TimeoutSec $SearchTimeout -NoThreadIncrease:$NoThreadIncrease
    if (-not $place) { return @{ state = 'busy' } }
    try { $found = @(& $Search) }
    catch {
        Write-Warning ('Command palette: the search of {0} failed: {1}' -f $name, $_.Exception.Message)
        return @{ state = 'failed' }
    }
    finally { Exit-UDCommandSearch -Place $place }

    $answer = ConvertTo-UDCommandAnswer -InputObject $found -PageSize $PageSize -Roles $Roles
    $left = Save-UDCommandHit -Window $shown -Source $Source -Item $answer.items
    if ($left) { Write-Warning ('Command palette: {0} hits of {1} have no script, since a window keeps at most {2}. Return fewer hits.' -f $left, $name, $Script:MaxWindowScripts) }
    $answer
}
