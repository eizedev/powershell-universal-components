function Get-UDPivotLocalName {
    <#
    .SYNOPSIS
        The variables code sets itself before it reads them: parameters, loop variables and those a
        statement sets first. A variable of the app with the same name does not matter to the code.
    .DESCRIPTION
        Only what is certain counts: every use of the name is in the block, function or loop that sets it.
        A name set under a condition and read after it is not returned.
    .PARAMETER Ast
        The code.
    .EXAMPLE
        Get-UDPivotLocalName -Ast { param($Query) $user = $Request.User; "$user $Query" }.Ast   # Query, user
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)
    $uses = [ordered]@{}
    foreach ($node in $Ast.FindAll({ $args[0] -is [System.Management.Automation.Language.VariableExpressionAst] -and $args[0].VariablePath.IsUnqualified }, $true)) {
        $name = $node.VariablePath.UserPath
        if (-not $uses.Contains($name)) { $uses[$name] = [System.Collections.Generic.List[object]]::new() }
        $uses[$name].Add($node)
    }
    $isIn = { param($Node, $Outer) $Node.Extent.StartOffset -ge $Outer.Extent.StartOffset -and $Node.Extent.EndOffset -le $Outer.Extent.EndOffset }
    # get_Keys(), not .Keys, which is an entry of that name when the code has a $keys
    foreach ($name in @($uses.get_Keys())) {
        $nodes = $uses[[object]$name]
        $first = $nodes | Sort-Object { $_.Extent.StartOffset } | Select-Object -First 1
        $use = Get-UDPivotVariableUse -Node $first
        if ($use.Kind -ne 'Set') { continue }
        # where the name is set, and the part of it that is read before
        $place = $use.Statement
        $reads = $null
        if ($place -is [System.Management.Automation.Language.ParameterAst]) {
            $reads = $place.DefaultValue
            while ($place -isnot [System.Management.Automation.Language.FunctionDefinitionAst] -and $place -isnot [System.Management.Automation.Language.FunctionMemberAst] -and $place -isnot [System.Management.Automation.Language.ScriptBlockAst]) { $place = $place.Parent }
        }
        elseif ($place -is [System.Management.Automation.Language.ForEachStatementAst]) { $reads = $place.Condition }
        elseif ($place -is [System.Management.Automation.Language.AssignmentStatementAst] -and $place.Operator -eq 'Equals') { $reads = $place.Right; $place = $place.Parent }
        else { continue }
        if (-not $nodes.Where({ -not (& $isIn $_ $place) -or ($reads -and (& $isIn $_ $reads)) }, 'First').Count) { $name }
    }
}
