function Use-UDPivotGlobalFunction {
    <#
    .SYNOPSIS
        Reads or puts back global functions of this runspace: a script block that calls global:Get-Name
        gets a copy of the app's function there for its call (Invoke-UDPivotStoreBlock).
    .PARAMETER Name
        The functions' names, without global:.
    .PARAMETER Before
        What a first call without it returned: puts these back and removes those that were not there.
    .EXAMPLE
        $before = Use-UDPivotGlobalFunction -Name 'Get-Ticket'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][string[]]$Name, [hashtable]$Before)
    # an empty module sees the global functions, not those of this one
    $global = [psmoduleinfo]::new($true)
    if ($Before) {
        foreach ($key in $Name) {
            if ($Before[$key]) { $null = & $global.NewBoundScriptBlock({ $ExecutionContext.InvokeProvider.Item.Set($args[0], $args[1]) }) "function:global:$key" $Before[$key] }
            else { & $global.NewBoundScriptBlock({ Remove-Item -LiteralPath "function:$($args[0])" -ErrorAction Ignore }) $key }
        }
        return
    }
    $found = @{}
    foreach ($key in $Name) { $found[$key] = (& $global.NewBoundScriptBlock({ Get-Item -LiteralPath "function:$($args[0])" -ErrorAction Ignore }) $key).ScriptBlock }
    $found
}
