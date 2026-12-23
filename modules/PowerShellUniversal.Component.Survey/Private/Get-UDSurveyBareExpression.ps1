function Get-UDSurveyBareExpression {
    <#
    .SYNOPSIS
        A SurveyJS expression with 'x' for each text in quotes, which may hold braces of its own.
    .DESCRIPTION
        For checks that look for names in braces. An empty text stays empty, as ''.
    .PARAMETER Expression
        The expression.
    .EXAMPLE
        Get-UDSurveyBareExpression -Expression '{a} = "{b}"'
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Expression)

    $Expression -replace '''(?>(?:\\[''"]|[^''])*)''|"(?>(?:\\[''"]|[^"])*)"', { $_.Length -gt 2 ? "'x'" : "''" }
}
