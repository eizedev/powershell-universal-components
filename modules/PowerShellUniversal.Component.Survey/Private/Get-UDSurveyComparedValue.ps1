function Get-UDSurveyComparedValue {
    <#
    .SYNOPSIS
        What a SurveyJS expression compares a field with by = <> > >= < or <=, on either side of it.
    .PARAMETER Text
        The expression.
    .PARAMETER Match
        The field in braces, a match in this text.
    .EXAMPLE
        Get-UDSurveyComparedValue -Text "{a} = 'x'" -Match ([regex]::Match("{a} = 'x'", '\{a\}'))
    .OUTPUTS
        System.String: a text in quotes, a number, a word or a field in braces. Nothing without such a
        comparison, and for a list in brackets.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Text, [Parameter(Mandatory)][System.Text.RegularExpressions.Match]$Match)

    $value, $operator = '(?<value>''[^'']*''|\{[^{}]+\}|-?[\w.]+)', '(?:<=|>=|<>|!=|==|=|<|>)'
    $after = [regex]::Match($Text.Substring($Match.Index + $Match.Length), "^[\s)]*$operator[\s(]*$value")
    if ($after.Success) { return $after.Groups['value'].Value }
    $before = [regex]::Match($Text.Substring(0, $Match.Index), "$value[\s)]*$operator[\s(]*\z")
    if ($before.Success) { return $before.Groups['value'].Value }
}
