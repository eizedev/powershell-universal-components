function Get-UDSurveyPatternProblem {
    <#
    .SYNOPSIS
        Why a pattern does not work in the browser, or nothing.
    .DESCRIPTION
        The form checks patterns with JavaScript, in every browser of the last years without the "u" flag.
        Some of what .NET knows is an error there, and some means something else and never matches.
    .PARAMETER Pattern
        The regular expression.
    .EXAMPLE
        Get-UDSurveyPatternProblem -Pattern '(?i)^chg'
    .OUTPUTS
        System.String, or nothing when the pattern works.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Pattern)

    if ($Pattern.Length -gt 5000) { return 'the pattern is longer than 5000 characters' }
    # escaped characters aside, so that \\A is a backslash and an A
    $plain = $Pattern -replace '\\\\', '__'
    $dotNetOnly = [ordered]@{
        '(?<!\\)\(\?[a-zA-Z]*-?[a-zA-Z]+[:)]' = 'options such as (?i): write [Aa], or in a definition "caseInsensitive": true'
        '(?<!\\)\(\?#'                        = 'comments (?#...)'
        '(?<!\\)\(\?>'                        = 'atomic groups (?>...)'
        '(?<!\\)\(\?\('                       = 'conditions (?(...)...)'
        '(?<!\\)\(\?(''|<\d|<\w*-)'           = 'groups (?''name''...), (?<1>...) and (?<a-b>...): write (?<name>...)'
        '\\k'''                               = '\k''name'': write \k<name>'
        '\\[ae]'                              = '\a and \e: write \x07 and \x1B'
        '\\[AZzG]'                            = '\A, \Z, \z and \G: write ^ and $'
        '\\[pP]\{'                            = '\p{...}: write the characters, such as [A-Za-z\u00C0-\u024F]'
        '(?<!\\)\[[^\]]*-\['                  = 'a class without another one [a-z-[aeiou]]'
    }
    foreach ($entry in $dotNetOnly.GetEnumerator()) { if ($plain -cmatch $entry.Key) { return 'the pattern {0} cannot be checked in the browser. JavaScript does not know {1}.' -f $Pattern, $entry.Value } }
    # [] and [^] are sound in JavaScript only
    if ($plain -match '\[\^?\]') { return }
    try { $null = [regex]::new($Pattern) }
    catch { 'the pattern {0} is broken: {1}' -f $Pattern, $_.Exception.GetBaseException().Message }
}
