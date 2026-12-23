function Get-UDSurveyExpressionProblem {
    <#
    .SYNOPSIS
        What is wrong with a SurveyJS expression, or nothing.
    .DESCRIPTION
        Reads the expression from left to right and checks that values and operators alternate, that
        brackets and quotes close and that every function exists. SurveyJS itself only writes such an
        error to the browser's console, and the field then never appears.
    .PARAMETER Expression
        The expression.
    .EXAMPLE
        Get-UDSurveyExpressionProblem -Expression '{a} = '
    .OUTPUTS
        System.String, or nothing when the expression is sound.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Expression)

    if ($Expression.Length -gt 20000) { return 'is longer than 20000 characters' }
    $token = '\G\s*(?:(?<value>\{[^{}]+\}|''(?>(?:\\[''"]|[^''])*)''|"(?>(?:\\[''"]|[^"])*)")|(?<symbol><=|>=|<>|!=|==|&&|\|\||\*=|[=<>+\-*/%^])|(?<open>[(\[])|(?<close>[)\]])|(?<comma>,)|(?<not>!)|(?<word>-?[\p{L}\p{N}_.$:]+))'
    $binary = 'and', 'or', 'contains', 'contain', 'notcontains', 'notcontain', 'anyof', 'allof', 'equal', 'notequal', 'greater', 'less', 'greaterorequal', 'lessorequal'
    # read with a start position and \G, so a long expression is not copied for each of its parts
    $any = [regex]::new($token)
    # a minus where a value is due belongs to the number
    $atValue = [regex]::new($token.Replace('(?<symbol>', '(?<word>-[\d.]+)|(?<symbol>'))
    $openCall, $closeCall, $closeList = [regex]::new('\G\s*\('), [regex]::new('\G\s*\)'), [regex]::new('\G\s*\]')
    $brackets = [System.Collections.Generic.Stack[string]]::new()
    $needsValue = $true
    $position = 0
    $end = $Expression.TrimEnd().Length
    while ($position -lt $end) {
        $match = ($needsValue ? $atValue : $any).Match($Expression, $position)
        if (-not $match.Success) { return 'cannot be read from "{0}"' -f $Expression.Substring($position).Trim() }
        $position = $match.Index + $match.Length
        $text = $match.Value.Trim()
        if ($text[0] -eq '{' -and ($text.Length -gt 202 -or ($text -split '[.\[]').Count -gt 10)) { return 'reads a name of more than 200 characters or 10 parts' }
        $kind = @('value', 'symbol', 'open', 'close', 'comma', 'not', 'word' | Where-Object { $match.Groups[$_].Success })[0]
        if ($kind -eq 'word' -and -not $needsValue) {
            if ($text -in 'empty', 'notempty') { continue }
            if ($text -in $binary) { $kind = 'symbol' }
        }
        if ($kind -eq 'word' -and ($next = $openCall.Match($Expression, $position)).Success) {
            if ($text -notin $Script:DefinitionKeys.functions) { return 'uses the function "{0}", which does not exist' -f $text }
            if ($next.Length -gt 1) { return 'has a space between "{0}" and its bracket' -f $text }
            if (-not $needsValue) { return 'misses an operator before "{0}"' -f $text }
            $position += $next.Length
            $brackets.Push('call')
            if (($next = $closeCall.Match($Expression, $position)).Success) { $position += $next.Length; $null = $brackets.Pop(); $needsValue = $false }
            continue
        }
        switch ($kind) {
            { $_ -in 'value', 'word' } { if (-not $needsValue) { return 'misses an operator before "{0}"' -f $text }; $needsValue = $false }
            'not' { if (-not $needsValue) { return 'misses an operator before "!"' } }
            'symbol' { if ($needsValue) { return 'misses a value before "{0}"' -f $text }; $needsValue = $true }
            'open' {
                if (-not $needsValue) { return 'misses an operator before "{0}"' -f $text }
                $brackets.Push($text)
                if ($text -eq '[' -and ($next = $closeList.Match($Expression, $position)).Success) { $position += $next.Length; $null = $brackets.Pop(); $needsValue = $false }
            }
            'comma' { if ($needsValue -or -not $brackets.Count -or $brackets.Peek() -eq '(') { return 'has a comma where none belongs' }; $needsValue = $true }
            'close' {
                $opened = $brackets.Count ? $brackets.Pop() : ''
                if ($needsValue -or ($text -eq ']') -ne ($opened -eq '[') -or -not $opened) { return 'has a "{0}" where none belongs' -f $text }
            }
        }
    }
    if ($needsValue) { return 'ends where a value is missing' }
    if ($brackets.Count) { return 'misses a closing bracket' }
}
