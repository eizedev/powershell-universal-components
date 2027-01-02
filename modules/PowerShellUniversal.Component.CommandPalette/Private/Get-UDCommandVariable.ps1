function Get-UDCommandVariable {
    <#
    .SYNOPSIS
        The variables a script names, with the values they have now.
    .DESCRIPTION
        PSU takes a script's variables when it is registered. For an entry made in a loop that is too late: by then the
        loop is over. So New-UDCommandItem and New-UDCommandSource take them at once.
    .PARAMETER Script
        The script's text.
    .PARAMETER Cmdlet
        The $PSCmdlet of the command the app called, which knows the app's variables.
    .EXAMPLE
        Get-UDCommandVariable -Script $OnClick.GetScriptBlock() -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Script, [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet)
    $found = @{}
    $ast = [System.Management.Automation.Language.Parser]::ParseInput($Script, [ref]$null, [ref]$null)
    foreach ($one in $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.VariableExpressionAst] }, $true)) {
        $name = $one.VariablePath.UserPath -replace '^(local|script|using):'
        # those PSU or PowerShell sets when the script runs
        if ($one.VariablePath.DriveName -or $one.VariablePath.IsGlobal -or $name -in $Script:LiveVariables -or $found.ContainsKey($name)) { continue }
        $variable = $Cmdlet.SessionState.PSVariable.Get($name)
        if ($variable -and -not ($variable.Options -band 'ReadOnly, Constant')) { $found[$name] = $variable.Value }
    }
    $found
}
