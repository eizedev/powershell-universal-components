function Get-UDCommandState {
    <#
    .SYNOPSIS
        What all palettes of this PSU process share: the searches that run, how long each source takes, and the
        scripts of the hits a window shows.
    .DESCRIPTION
        PSU runs each script in a runspace of its own, so a module variable would not do. The tables are changed only by
        Use-UDCommandState, which holds the lock.
    .EXAMPLE
        $state = Get-UDCommandState
    .OUTPUTS
        System.Collections.Hashtable with Running, Speed, Windows and Threads.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param()
    $domain = [System.AppDomain]::CurrentDomain
    $state = $domain.GetData($Script:StateName)
    if ($state) { return $state }
    [System.Threading.Monitor]::Enter($domain)
    try {
        $state = $domain.GetData($Script:StateName)
        if (-not $state) {
            $state = @{ Running = @{}; Speed = @{}; Windows = @{}; Threads = 0 }
            $domain.SetData($Script:StateName, $state)
        }
    }
    finally { [System.Threading.Monitor]::Exit($domain) }
    $state
}
