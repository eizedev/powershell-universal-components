function ConvertTo-UDSurveyExpression {
    <#
    .SYNOPSIS
        One node of a PowerShell condition as a SurveyJS expression (ConvertTo-UDSurveyCondition).
    .PARAMETER Ast
        The syntax node.
    .EXAMPLE
        ConvertTo-UDSurveyExpression -Ast { $Context.a -eq 1 }.Ast.EndBlock.Statements[0]
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.Ast]$Ast)

    switch ($Ast.GetType().Name) {
        'PipelineAst' { if ($Ast.PipelineElements.Count -eq 1) { return ConvertTo-UDSurveyExpression -Ast $Ast.PipelineElements[0] } }
        'CommandExpressionAst' { return ConvertTo-UDSurveyExpression -Ast $Ast.Expression }
        'ParenExpressionAst' { return '({0})' -f (ConvertTo-UDSurveyExpression -Ast $Ast.Pipeline) }
        'UnaryExpressionAst' { if ([string]$Ast.TokenKind -in 'Not', 'Exclaim') { return '!({0})' -f (ConvertTo-UDSurveyExpression -Ast $Ast.Child) } }
        'BinaryExpressionAst' { return ConvertTo-UDSurveyComparison -Ast $Ast }
        { $_ -in 'MemberExpressionAst', 'IndexExpressionAst' } {
            $field = Get-UDSurveyMemberName -Ast $Ast
            $source = $field.Source
            if ($field.Name -and $source -in '$Context', '$Item') { return ($source -eq '$Item' ? '{{panel.{0}}}' : '{{{0}}}') -f $field.Name }
        }
        'StringConstantExpressionAst' {
            if ($Ast.StringConstantType -eq 'BareWord') { break }
            # SurveyJS knows \' as the only escape, so a backslash there cannot stand for itself
            if ($Ast.Value -match '\\($|[''"])') { Stop-UDSurvey -Id 'Condition' -Message ('A condition cannot compare with a text whose backslash stands before a quote or at the end: {0}' -f $Ast.Extent.Text) }
            return "'{0}'" -f $Ast.Value.Replace("'", "\'")
        }
        'ConstantExpressionAst' { return [string]::Format([cultureinfo]::InvariantCulture, '{0}', $Ast.Value) }
        { $_ -in 'ArrayLiteralAst', 'ArrayExpressionAst' } {
            $list = Get-UDSurveyListItem -Ast $Ast
            return '[{0}]' -f (($list | ForEach-Object { ConvertTo-UDSurveyExpression -Ast $_ }) -join ', ')
        }
        'VariableExpressionAst' { if ($Ast.Extent.Text -in '$true', '$false') { return $Ast.VariablePath.UserPath.ToLowerInvariant() } }
    }
    $hint = if ($Ast -is [System.Management.Automation.Language.VariableExpressionAst]) { ' The browser evaluates the condition and knows no PowerShell variables: write the value itself, or build the condition as a string.' }
    Stop-UDSurvey -Id 'Condition' -Message ('A condition cannot use "{0}". Allowed are $Context.<field> or $Item.<field>, fixed values, -eq -ne -gt -ge -lt -le -in -contains -and -or -not and brackets.{1}' -f $Ast.Extent.Text, $hint)
}
