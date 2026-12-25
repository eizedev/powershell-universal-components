function Get-UDSurveyComparedValue {
    <#
    .SYNOPSIS
        What a SurveyJS expression compares a field with, on either side of it.
    .DESCRIPTION
        For = <> > >= < <= and their words (equal, notequal, greater ...). Only the field itself counts,
        also in brackets: count({a}) and {a} + 1 are values of their own.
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

    $value, $operator = '(?<value>''[^'']*''|\{[^{}]+\}|-?[\w.]+)', '(?:<=|>=|<>|!=|==|=|<|>|(?:(?:not)?equal|(?:greater|less)(?:orequal)?)\b)'
    $before, $after = $Text.Substring(0, $Match.Index), $Text.Substring($Match.Index + $Match.Length)
    while ($before -match '(?<!\w)\(\s*\z' -and $after -match '^\s*\)') { $before, $after = ($before -replace '\(\s*\z'), ($after -replace '^\s*\)') }
    if ($before -match '([-+*/%^]|\bpower)\s*\z' -or $after -match '^\s*([-+*/%^]|power\b)') { return }
    $right = [regex]::Match($after, "^\s*$operator[\s(]*$value", 'IgnoreCase')
    if ($right.Success) { return $right.Groups['value'].Value }
    $left = [regex]::Match($before, "$value[\s)]*$operator\s*\z", 'IgnoreCase')
    if ($left.Success) { return $left.Groups['value'].Value }
}
