function Test-UDSurveyExistenceCheck {
    <#
    .SYNOPSIS
        Whether a script only asks if $EventData.Context exists, without reading an answer from it.
    .DESCRIPTION
        True for if ($EventData.Context), -not $EventData.Context, a comparison with $null, and these
        joined with -and or -or.
    .PARAMETER Ast
        The node of $EventData.Context.
    .EXAMPLE
        Test-UDSurveyExistenceCheck -Ast $node
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)

    $parent = $Ast.Parent
    if ($parent -is [System.Management.Automation.Language.UnaryExpressionAst]) { return [string]$parent.TokenKind -in 'Not', 'Exclaim' }
    if ($parent -is [System.Management.Automation.Language.BinaryExpressionAst]) {
        return [string]$parent.Operator -in 'And', 'Or' -or '$null' -in $parent.Left.Extent.Text, $parent.Right.Extent.Text
    }
    # the condition of an if holds a pipeline with the bare expression
    $node = $Ast
    while ($node.Parent -is [System.Management.Automation.Language.CommandExpressionAst] -or $node.Parent -is [System.Management.Automation.Language.PipelineAst] -or $node.Parent -is [System.Management.Automation.Language.ParenExpressionAst]) { $node = $node.Parent }
    if ($node.Parent -is [System.Management.Automation.Language.IfStatementAst]) { return @($node.Parent.Clauses | Where-Object { $_.Item1 -eq $node }).Count -gt 0 }
    $node.Parent -is [System.Management.Automation.Language.UnaryExpressionAst]
}
