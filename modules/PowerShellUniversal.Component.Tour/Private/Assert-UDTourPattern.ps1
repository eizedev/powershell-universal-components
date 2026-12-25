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
    # every escape that stands for a letter is one letter from here on, so what is left has a meaning
    $letters = $Pattern -replace '\\(?![AZzGpPaebBck]).', '_'
    # and so is every class
    $plain = $letters -replace '\[[^\]]*\]', 'x'
    $escape = [regex]::Match($letters, '\\(?:[AZzGpPae]|c(?![A-Za-z])|k(?!<)).?').Value
    $group = [regex]::Match($plain, '\(\?(?!:|=|!|<=|<!|<[A-Za-z_]\w*>)[^)]?').Value
    # a class without some of its letters is one in .NET only
    $other = [regex]::Match($letters, '\[(?>\^?)[^\]\[]+-\[(?!\])').Value
    # a bracket right after the start of a class: a letter in .NET, the end of the class in JavaScript
    $empty = [regex]::Match($letters, '^(?>[^\[]|\[(?!\^?\])\^?[^\]]+\])*(?<class>\[\^?\])').Groups['class'].Value
    # .NET lets a start, an end or a word boundary repeat
    $repeated = [regex]::Match($plain, '(?:[\^$]|\\[bB])(?:[*+?]|\{\d)').Value
    # it lets a look back repeat too, and two groups share a name
    $look = [regex]::Match($plain, '\(\?<[=!](?:[^()]|(?<open>\()|(?<-open>\)))*(?(open)(?!))\)(?:[*+?]|\{\d)').Value
    $names = [regex]::Matches($plain, '\(\?<([A-Za-z_]\w*)>') | Group-Object -Property { $_.Groups[1].Value } -CaseSensitive
    $twice = ($names | Where-Object Count -GT 1 | Select-Object -First 1).Group.Value | Select-Object -Last 1
    $foreign = $escape, $group, $other, $empty, $repeated, $look, $twice | Where-Object { $_ } | Select-Object -First 1
    if ($foreign) {
        Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: JavaScript, which checks -ExpectedPattern in the browser, does not read '$foreign' as PowerShell does. Upper and lower case never matter; ^ and `$ are the start and the end."
    }
    try { $null = [regex]::new($Pattern) }
    catch { Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: -ExpectedPattern '$Pattern' is not a valid pattern. $($_.Exception.InnerException.Message)" }
}
