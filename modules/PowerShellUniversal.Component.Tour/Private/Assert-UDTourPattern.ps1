function Assert-UDTourPattern {
    <#
    .SYNOPSIS
        Stops on a regular expression the browser cannot read.
    .DESCRIPTION
        .NET and JavaScript differ, so what only .NET has is refused by name, and .NET checks the rest.
    .PARAMETER Pattern
        The regular expression.
    .EXAMPLE
        Assert-UDTourPattern -Pattern '^SRV-\d+$'
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Pattern)
    # every escape that stands for a letter becomes two letters, so what is left has a meaning and keeps its place
    $letters = $Pattern -replace '\\(?![AZzGpPaebBck<''0-9]).', '__'
    # and so does every class
    $plain = $letters -replace '\[[^\]]*\]', { 'x' * $_.Length }
    $names = [regex]::Matches($plain, '\(\?<([A-Za-z_]\w*)>') | Group-Object -Property { $_.Groups[1].Value } -CaseSensitive
    $foreign = @(
        [regex]::Match($letters, '\\(?:[AZzGpPae]|c(?![A-Za-z]))')
        # what a group matched, once more: the two count groups differently, and one that comes later differs too
        [regex]::Match($plain, '\\(?:\d+|k(?:<\w+>|''\w+'')?|<\w+>|''\w+'')')
        [regex]::Match($plain, '\(\?(?!:|=|!|<=|<!|<[A-Za-z_]\w*>)[^)]?')
        # a class without some of its letters is one in .NET only
        [regex]::Match($letters, '\[(?>\^?)[^\]\[]+-\[(?!\])')
        # a bracket right after the start of a class: a letter in .NET, the end of the class in JavaScript
        [regex]::Match($letters, '^(?>[^\[]|\[(?!\^?\])\^?[^\]]+\])*(?<class>\[\^?\])').Groups['class']
        # .NET lets a start, an end or a word boundary repeat, a look back too
        [regex]::Match($plain, '(?:[\^$]|\\[bB])(?:[*+?]|\{\d)')
        [regex]::Match($plain, '\(\?<[=!](?:[^()]|(?<open>\()|(?<-open>\)))*(?(open)(?!))\)(?:[*+?]|\{\d)')
        # and two groups share a name
        $names | Where-Object Count -GT 1 | ForEach-Object { $_.Group[1] }
    ) | Where-Object Success | Select-Object -First 1
    if ($foreign) {
        $part = $Pattern.Substring($foreign.Index, $foreign.Length)
        Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: JavaScript, which checks -ExpectedPattern in the browser, does not read '$part' as PowerShell does. Write it another way. Upper and lower case never matter; ^ and `$ are the start and the end."
    }
    try { $null = [regex]::new($Pattern) }
    catch { Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: -ExpectedPattern '$Pattern' is not a valid pattern. Write it another way. $($_.Exception.InnerException.Message)" }
}
