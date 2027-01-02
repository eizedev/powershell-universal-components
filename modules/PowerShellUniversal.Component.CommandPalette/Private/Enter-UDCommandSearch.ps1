function Enter-UDCommandSearch {
    <#
    .SYNOPSIS
        Takes one of the places for searches, or says that none is free.
    .DESCRIPTION
        PSU runs a limited number of scripts at once, for all apps together. Test-UDCommandPlace has the rules for who gets a
        place. A source counts as slow while one of its searches runs for over a second, or when its last ones did.
        A place is given back when the search ends. One whose runspace does something else by now is given back here.
    .PARAMETER Source
        The source, with its app and palette.
    .PARAMETER MaxConcurrentSearches
        The places for all sources.
    .PARAMETER MaxPerSource
        The places for one source.
    .PARAMETER TimeoutSec
        A search that takes longer counts as hanging and is named in the log, once.
    .PARAMETER NoThreadIncrease
        Leaves the thread pool of PSU's process as it is.
    .EXAMPLE
        $place = Enter-UDCommandSearch -Source 'Portal/palette/Servers' -MaxConcurrentSearches 8 -MaxPerSource 4 -TimeoutSec 10
    .OUTPUTS
        System.String: the place, for Exit-UDCommandSearch. Nothing when none is free.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param(
        [Parameter(Mandatory)][string]$Source,
        [Parameter(Mandatory)][int]$MaxConcurrentSearches,
        [Parameter(Mandatory)][int]$MaxPerSource,
        [Parameter(Mandatory)][int]$TimeoutSec,
        [switch]$NoThreadIncrease
    )
    $runspace = [System.Management.Automation.Runspaces.Runspace]::DefaultRunspace
    $answer = Use-UDCommandState {
        param($State, $Source, $Max, $MaxPerSource, $TimeoutSec, $Runspace, $SlowMs, $NoThreadIncrease)
        if (-not $NoThreadIncrease) { Add-UDCommandThread -State $State -Count $Max }
        $now = [System.Diagnostics.Stopwatch]::GetTimestamp()
        $running = $State.Running
        foreach ($id in @($running.PSBase.Keys)) {
            $one = $running[$id].Runspace
            if ($one.InstanceId -eq $Runspace.InstanceId -or $one.RunspaceStateInfo.State -ne 'Opened' -or $one.RunspaceAvailability -eq 'Available') { $running.Remove($id) }
        }
        $late = [System.Collections.Generic.List[string]]::new()
        $count = @{ Max = $Max; MaxPerSource = $MaxPerSource; Running = $running.Count; Mine = 0; Slow = 0; Hanging = 0; IsKnown = $State.Speed.ContainsKey($Source); IsSlow = $State.Speed[$Source] -gt $SlowMs }
        foreach ($search in $running.PSBase.Values) {
            $ms = [System.Diagnostics.Stopwatch]::GetElapsedTime($search.Started, $now).TotalMilliseconds
            if ($search.Source -eq $Source) { $count.Mine++; if ($ms -gt $SlowMs) { $count.IsSlow = $true } }
            if ($ms -gt $TimeoutSec * 1000) {
                $count.Hanging++
                if (-not $search.Logged) { $search.Logged = $true; $late.Add($search.Source) }
            }
            elseif ($ms -gt $SlowMs -or $State.Speed[$search.Source] -gt $SlowMs) { $count.Slow++ }
        }
        $count.IsCrowded = [bool]$State.Crowded -and [System.Diagnostics.Stopwatch]::GetElapsedTime($State.Crowded, $now).TotalMilliseconds -lt $SlowMs
        $free = Test-UDCommandPlace @count
        # turned away for want of places, not because this source has all it may have
        if (-not $free -and -not $count.IsSlow -and ($count.Mine -eq 0 -or ($count.IsKnown -and $count.Mine -lt $MaxPerSource))) { $State.Crowded = $now }
        $place = $null
        if ($free) {
            $place = [guid]::NewGuid().ToString('N')
            $running[$place] = @{ Source = $Source; Started = $now; Runspace = $Runspace; Logged = $false }
        }
        @{ Place = $place; Late = $late }
    } $Source $MaxConcurrentSearches $MaxPerSource $TimeoutSec $runspace $Script:SlowSearchMs $NoThreadIncrease
    foreach ($name in $answer.Late) {
        Write-Warning ('Command palette: a search of {0} still runs after {1} seconds and keeps its place. Give the script a time limit of its own, such as -TimeoutSec and -OperationTimeoutSeconds.' -f $name, $TimeoutSec)
    }
    $answer.Place
}
