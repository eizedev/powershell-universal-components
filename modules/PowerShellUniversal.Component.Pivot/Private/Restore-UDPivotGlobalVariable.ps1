function Restore-UDPivotGlobalVariable {
    <#
    .SYNOPSIS
        Puts the named global variables of this runspace back: gives them the values they had, removes
        those that were not set. The runspace serves other readers after this call.
    .DESCRIPTION
        Only the names the store's code sets: a module it loads stays loaded, and its global variables
        with it.
    .PARAMETER Name
        The names, as Get-UDPivotGlobalVariable got them.
    .PARAMETER Before
        What Get-UDPivotGlobalVariable returned before the call.
    .EXAMPLE
        Restore-UDPivotGlobalVariable -Name count -Before $before
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][AllowEmptyCollection()][string[]]$Name, [Parameter(Mandatory)][hashtable]$Before)
    $variables = $ExecutionContext.SessionState.PSVariable
    foreach ($key in $Name) {
        $variable = $variables.Get("global:$key")
        if ($Before.ContainsKey($key)) {
            # methods, not Set-Variable: see Invoke-UDPivotStoreBlock
            if ($variable -and ([object]::ReferenceEquals($variable.Value, $Before[$key]) -or $variable.Options -match 'ReadOnly|Constant')) { continue }
            # anew: the block may have given the variable a type the value before does not have
            if ($variable) { $variables.Remove($variable) }
            $variables.Set("global:$key", $Before[$key])
        }
        elseif ($variable) { Remove-Variable -Name ([wildcardpattern]::Escape($key)) -Scope Global -Force -ErrorAction Ignore }
    }
}
