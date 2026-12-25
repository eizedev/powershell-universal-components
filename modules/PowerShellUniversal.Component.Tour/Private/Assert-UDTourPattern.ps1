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
    # an escaped backslash or bracket stands for itself, and so does "(?" in a character class
    $bare = $Pattern -replace '\\\\' -replace '\\[(\[\]]'
    # outside of classes: each of them is one letter
    $plain = $bare -replace '\[[^\]]*\]', 'x'
    # and without any escape: only the brackets that make a group are left
    $groups = $Pattern -replace '\\.', 'x' -replace '\[[^\]]*\]', 'x'
    $escape = [regex]::Match($bare, '\\[AZzGpP]').Value
    $group = [regex]::Match($groups, '\(\?(?!:|=|!|<=|<!|<[A-Za-z_]\w*>)[^)]?').Value
    # what .NET reads in another way: a class without some of its letters, the bell and the escape sign
    $other = [regex]::Match($bare, '\[(?:[^\]\[\\]|\\.)*-\[|\\[ae]').Value
    # a bracket right after the start of a class: a letter in .NET, the end of the class in JavaScript
    $empty = [regex]::Match(($Pattern -replace '\\.', 'x'), '^(?>[^\[]|\[(?!\^?\])\^?[^\]]+\])*(?<class>\[\^?\])').Groups['class'].Value
    # .NET lets a start, an end or a word boundary repeat
    $repeated = [regex]::Match($plain, '(?:(?<!\\)[\^$]|\\[bB])(?:[*+?]|\{\d)').Value
    # it lets a look back repeat too, and two groups share a name
    $look = [regex]::Match($groups, '\(\?<[=!](?:[^()]|(?<open>\()|(?<-open>\)))*(?(open)(?!))\)(?:[*+?]|\{\d)').Value
    $names = [regex]::Matches($groups, '\(\?<([A-Za-z_]\w*)>') | Group-Object -Property { $_.Groups[1].Value } -CaseSensitive
    $twice = ($names | Where-Object Count -GT 1 | Select-Object -First 1).Group.Value | Select-Object -Last 1
    $foreign = $escape, $group, $other, $empty, $repeated, $look, $twice | Where-Object { $_ } | Select-Object -First 1
    if ($foreign) {
        Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: JavaScript, which checks -ExpectedPattern in the browser, cannot read '$foreign' here. Upper and lower case never matter; ^ and `$ are the start and the end."
    }
    try { $null = [regex]::new($Pattern) }
    catch { Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: the browser cannot read -ExpectedPattern '$Pattern'. $($_.Exception.InnerException.Message)" }
}
