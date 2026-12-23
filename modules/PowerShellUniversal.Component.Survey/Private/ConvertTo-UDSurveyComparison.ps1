function ConvertTo-UDSurveyComparison {
    <#
    .SYNOPSIS
        A comparison, -and or -or of a PowerShell condition as a SurveyJS expression.
    .DESCRIPTION
        Keeps PowerShell's meaning where SurveyJS differs: -and and -or get brackets (PowerShell reads
        them from left to right, SurveyJS binds -and tighter), a comparison with $null or '' asks for an
        empty field, and an untouched switch counts as $false.
    .PARAMETER Ast
        The binary expression.
    .EXAMPLE
        ConvertTo-UDSurveyComparison -Ast { $Context.a -eq $null }.Ast.EndBlock.Statements[0].PipelineElements[0].Expression
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.BinaryExpressionAst]$Ast)

    $kind = [string]$Ast.Operator
    $left, $right = $Ast.Left, $Ast.Right
    if ($kind -in 'And', 'Or') {
        $sides = foreach ($side in $left, $right) {
            $text = ConvertTo-UDSurveyExpression -Ast $side
            if ($side -is [System.Management.Automation.Language.BinaryExpressionAst] -and [string]$side.Operator -in 'And', 'Or') { "($text)" } else { $text }
        }
        return '{0} {1} {2}' -f $sides[0], $kind.ToLowerInvariant(), $sides[1]
    }
    $isList = { param($node) $node -is [System.Management.Automation.Language.ArrayLiteralAst] -or $node -is [System.Management.Automation.Language.ArrayExpressionAst] -or ($node -is [System.Management.Automation.Language.ParenExpressionAst] -and @(Get-UDSurveyListItem -Ast $node).Count -gt 1) }
    # both ask whether a list holds a value: a fixed list, or the answers of a field with several values
    if ($kind -in 'Iin', 'Icontains') {
        $list, $value = $kind -eq 'Iin' ? @($right, $left) : @($left, $right)
        $valueText = ConvertTo-UDSurveyExpression -Ast $value
        if (& $isList $list) { return '{0} anyof [{1}]' -f $valueText, ((Get-UDSurveyListItem -Ast $list | ForEach-Object { ConvertTo-UDSurveyExpression -Ast $_ }) -join ', ') }
        $listText = ConvertTo-UDSurveyExpression -Ast $list
        if ($listText.StartsWith('{')) { return '{0} contains {1}' -f $listText, $valueText }
        if ($kind -eq 'Iin') { return '{0} anyof [{1}]' -f $valueText, $listText }
    }
    $operator = @{ Ieq = '='; Ine = '<>'; Igt = '>'; Ige = '>='; Ilt = '<'; Ile = '<=' }[$kind]
    if (-not $operator) { Stop-UDSurvey -Id 'Condition' -Message ('A condition cannot use "{0}". Allowed are -eq -ne -gt -ge -lt -le -in -contains -and -or -not.' -f $Ast.Extent.Text) }
    if ($operator -in '=', '<>') {
        $isEmpty = $operator -eq '='
        foreach ($pair in @($left, $right), @($right, $left)) {
            $constant, $field = $pair[0].Extent.Text, $pair[1]
            if ($constant -in '$null', "''", '""') { return '{0} {1}' -f (ConvertTo-UDSurveyExpression -Ast $field), ($isEmpty ? 'empty' : 'notempty') }
            if ($constant -eq '$false') {
                $text = ConvertTo-UDSurveyExpression -Ast $field
                return ($isEmpty ? '({0} empty or {0} = false)' : '({0} notempty and {0} <> false)') -f $text
            }
        }
    }
    '{0} {1} {2}' -f (ConvertTo-UDSurveyExpression -Ast $left), $operator, (ConvertTo-UDSurveyExpression -Ast $right)
}
