function Get-UDSurveyMemberName {
    <#
    .SYNOPSIS
        What $a.name or $a['name'] reads: the text before the name and the name.
    .PARAMETER Ast
        The syntax node.
    .EXAMPLE
        Get-UDSurveyMemberName -Ast { $Context.site }.Ast.EndBlock.Statements[0].PipelineElements[0].Expression
    .OUTPUTS
        System.Management.Automation.PSCustomObject with Source and Name. Name is $null for a method, a
        computed name and every other node.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)

    $source = $name = $null
    if ($Ast -is [System.Management.Automation.Language.MemberExpressionAst] -and $Ast -isnot [System.Management.Automation.Language.InvokeMemberExpressionAst]) { $source, $name = $Ast.Expression, $Ast.Member }
    elseif ($Ast -is [System.Management.Automation.Language.IndexExpressionAst]) { $source, $name = $Ast.Target, $Ast.Index }
    if ($name -isnot [System.Management.Automation.Language.StringConstantExpressionAst]) { $name = $null }
    [pscustomobject]@{ Source = $source ? $source.Extent.Text : $null; Name = $name ? $name.Value : $null }
}
