function ConvertTo-UDSurveyCondition {
    <#
    .SYNOPSIS
        Translates a PowerShell condition into the expression the browser evaluates.
    .DESCRIPTION
        The script block is read, never run: { $Context.engine -eq 'mssql' } becomes {#engine} = 'mssql'.
        $Context.<field> is a field of the form, $Item.<field> a field of the same entry of a repeating
        group. Anything ConvertTo-UDSurveyExpression does not know is an error that names the part. A
        string is a SurveyJS expression and passed on.
    .PARAMETER Condition
        A script block, a SurveyJS expression, or nothing.
    .EXAMPLE
        ConvertTo-UDSurveyCondition { $Context.env -in 'prod', 'stage' -and $Context.size -gt 100 }
    .OUTPUTS
        System.String, or $null without a condition.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Condition)

    if ($Condition -isnot [scriptblock]) {
        $text = [string]$Condition
        if ([string]::IsNullOrWhiteSpace($text)) { return $null }
        return $text
    }
    $statements = $Condition.Ast.EndBlock.Statements
    if ($statements.Count -ne 1) { Stop-UDSurvey -Id 'Condition' -Message ('A condition is one comparison, not {0} statements: {{{1}}}' -f $statements.Count, $Condition) }
    ConvertTo-UDSurveyExpression -Ast $statements[0]
}
