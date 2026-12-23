function Get-UDPivotGlobalName {
    <#
    .SYNOPSIS
        The global variables a command of a script block sets or removes: the names that stand in a call of
        Set-Variable, New-Variable, Remove-Variable or Clear-Variable with -Scope Global, and global:name in
        any call (-OutVariable global:name, Tee-Object -Variable global:name).
    .PARAMETER Command
        The command in the code.
    .EXAMPLE
        Get-UDPivotGlobalName -Command $node   # Set-Variable -Name count -Value 1 -Scope Global: count
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.CommandAst]$Command)
    $texts = $Command.FindAll({ $args[0] -is [System.Management.Automation.Language.StringConstantExpressionAst] }, $true).Value
    # the value is in the list as well: a name nobody set is neither restored nor removed
    $isGlobal = $texts -contains 'global' -and $Command.GetCommandName() -in 'Set-Variable', 'New-Variable', 'Remove-Variable', 'Clear-Variable', 'set', 'sv', 'nv', 'rv', 'clv'
    foreach ($text in $texts) {
        $name = $text -replace '^\+?(variable:)?global:'
        if (($isGlobal -or $name -ne $text) -and $name -and $name -notin (@('global', $Command.GetCommandName()) + $Script:StoreOwnVariables)) { $name }
    }
}
