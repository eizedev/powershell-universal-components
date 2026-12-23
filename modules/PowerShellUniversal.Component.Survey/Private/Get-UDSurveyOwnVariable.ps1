function Get-UDSurveyOwnVariable {
    <#
    .SYNOPSIS
        The names of the variables a script sets itself.
    .DESCRIPTION
        By an assignment, foreach, param, or a command that takes the name (Set-Variable item,
        -PipelineVariable item). $map[$Context.site] = 1 sets $map, not $Context.
    .PARAMETER Ast
        The script's syntax tree.
    .EXAMPLE
        Get-UDSurveyOwnVariable -Ast { foreach ($item in 1, 2) { $item } }.Ast
    .OUTPUTS
        System.String for each one, without $.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)

    $targets = [System.Collections.Generic.Stack[object]]::new()
    foreach ($node in $Ast.FindAll({ $true }, $true)) {
        switch ($node.GetType().Name) {
            'AssignmentStatementAst' { $targets.Push($node.Left) }
            'ForEachStatementAst' { $targets.Push($node.Variable) }
            'ParameterAst' { $targets.Push($node.Name) }
            'StringConstantExpressionAst' { if ($node.Parent -is [System.Management.Automation.Language.CommandAst]) { $node.Value } }
        }
    }
    while ($targets.Count) {
        $target = $targets.Pop()
        switch ($target.GetType().Name) {
            'VariableExpressionAst' { $target.VariablePath.UserPath -replace '^\w+:' }
            # [string]$a and [ValidateNotNull()]$a
            { $_ -in 'ConvertExpressionAst', 'AttributedExpressionAst' } { $targets.Push($target.Child) }
            # ($a, $b) inside a longer list
            'ParenExpressionAst' { $inner = $target.Pipeline.GetPureExpression(); if ($inner) { $targets.Push($inner) } }
            # $a, $b
            'ArrayLiteralAst' { foreach ($element in $target.Elements) { $targets.Push($element) } }
        }
    }
}
