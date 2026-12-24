function Get-UDPivotCallerVariable {
    <#
    .SYNOPSIS
        The variables of the app's functions and scripts that are running now, by name; the innermost wins.
    .DESCRIPTION
        For a store that a function of a module makes with script blocks of the app: from the module, only
        the call stack shows the variables of the function the blocks were written in. It does not show
        global ones, nor those a function gets from a dot-sourced file or Set-Variable.
    .EXAMPLE
        $caller = Get-UDPivotCallerVariable
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param()
    $variables = @{}
    foreach ($frame in Get-PSCallStack) {
        if ($frame.InvocationInfo.MyCommand.Module) { continue }
        # get_Values(), not .Values, which is an entry of that name when the app has a $values
        foreach ($variable in $frame.GetFrameVariables().get_Values()) { if (-not $variables.ContainsKey($variable.Name)) { $variables[$variable.Name] = $variable } }
    }
    $variables
}
