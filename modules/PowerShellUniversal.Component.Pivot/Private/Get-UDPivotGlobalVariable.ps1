function Get-UDPivotGlobalVariable {
    <#
    .SYNOPSIS
        The named global variables of this runspace with their values, for Restore-UDPivotGlobalVariable.
    .PARAMETER Name
        The names; one that is not set is left out.
    .EXAMPLE
        $before = Get-UDPivotGlobalVariable -Name count
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][string[]]$Name)
    $variables = $ExecutionContext.SessionState.PSVariable
    $before = @{}
    foreach ($key in $Name) {
        $variable = $variables.Get("global:$key")
        if ($variable) { $before[$key] = $variable.Value }
    }
    $before
}
