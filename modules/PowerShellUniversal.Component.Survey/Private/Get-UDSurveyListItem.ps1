function Get-UDSurveyListItem {
    <#
    .SYNOPSIS
        The elements of a list in a PowerShell condition: 'a', 'b' as well as @('a', 'b') and ('a', 'b').
    .PARAMETER Ast
        The syntax node.
    .EXAMPLE
        Get-UDSurveyListItem -Ast { 'a', 'b' }.Ast.EndBlock.Statements[0]
    .OUTPUTS
        System.Management.Automation.Language.Ast: the elements, one by one.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)

    switch ($Ast.GetType().Name) {
        'ArrayLiteralAst' { foreach ($element in $Ast.Elements) { $element } }
        'ArrayExpressionAst' { foreach ($statement in $Ast.SubExpression.Statements) { Get-UDSurveyListItem -Ast $statement } }
        'ParenExpressionAst' { Get-UDSurveyListItem -Ast $Ast.Pipeline }
        'PipelineAst' { if ($Ast.PipelineElements.Count -eq 1) { Get-UDSurveyListItem -Ast $Ast.PipelineElements[0] } else { $Ast } }
        'CommandExpressionAst' { Get-UDSurveyListItem -Ast $Ast.Expression }
        default { $Ast }
    }
}
