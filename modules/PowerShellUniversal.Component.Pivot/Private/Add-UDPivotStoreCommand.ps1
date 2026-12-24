function Add-UDPivotStoreCommand {
    <#
    .SYNOPSIS
        Takes the functions and aliases of the app that a script block of a store names, and returns the
        script blocks of the functions, also those taken before.
    .PARAMETER SessionState
        Where the block's names are looked up.
    .PARAMETER Origin
        The block's origin (Get-UDPivotStoreOrigin), which gets them.
    .PARAMETER Name
        The commands the block names.
    .EXAMPLE
        Add-UDPivotStoreCommand -SessionState $state -Origin $origin -Name 'Get-Ticket'
    .OUTPUTS
        System.Management.Automation.ScriptBlock
    #>
    [CmdletBinding()]
    [OutputType([scriptblock])]
    param([Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState, [Parameter(Mandatory)][pscustomobject]$Origin, [AllowEmptyCollection()][string[]]$Name)
    $open = [System.Collections.Generic.Queue[string]]::new()
    foreach ($command in $Name) { $open.Enqueue($command) }
    $seen = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    while ($open.Count) {
        # $script: is what the copy sees anyway; global: stays, as the copy looks there then
        $next = $open.Dequeue() -replace '^(script|local|private):'
        if (-not $seen.Add($next)) { continue }
        if (-not $Origin.Functions.ContainsKey($next) -and -not $Origin.Aliases.ContainsKey($next)) {
            $command = Get-UDPivotAppCommand -SessionState $SessionState -Name $next -Module $Origin.Module
            if ($command -is [System.Management.Automation.AliasInfo]) { $Origin.Aliases[$next] = $command.Definition }
            elseif ($command -is [System.Management.Automation.FunctionInfo]) { $Origin.Functions[$next] = $command.ScriptBlock }
        }
        # an alias may stand for another one
        if ($Origin.Aliases.ContainsKey($next)) { $open.Enqueue($Origin.Aliases[$next]) }
        elseif ($Origin.Functions.ContainsKey($next)) { $Origin.Functions[$next] }
    }
}
