function Add-UDCommandThread {
    <#
    .SYNOPSIS
        Lets .NET start as many threads at once as the palette has places, on top of those PSU has.
    .DESCRIPTION
        A script that waits for another system holds a thread of PSU's process. .NET starts one thread per processor core
        at once, and more only about one a second. On a server with four cores, four slow searches would so hold up every
        other script of PSU. The places of the palettes are added to that number once per process. Threads that are not
        needed are not started.
    .PARAMETER State
        The shared tables. Threads holds how many were added.
    .PARAMETER Count
        The places for all sources, -MaxConcurrentSearches.
    .EXAMPLE
        Add-UDCommandThread -State $State -Count 8
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][hashtable]$State, [Parameter(Mandatory)][int]$Count)
    $more = $Count - $State.Threads
    if ($more -le 0) { return }
    $workers = $ports = 0
    [System.Threading.ThreadPool]::GetMinThreads([ref]$workers, [ref]$ports)
    if ([System.Threading.ThreadPool]::SetMinThreads($workers + $more, $ports)) { $State.Threads = $Count }
}
