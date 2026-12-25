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
    $escape = [regex]::Match($bare, '\\[AZzGpP]').Value
    $group = [regex]::Match(($bare -replace '\[[^\]]*\]'), '\(\?(?!:|=|!|<=|<!|<[A-Za-z_]\w*>)[^)]?').Value
    # what .NET reads in another way: a class without some of its letters, and the bell
    $other = [regex]::Match($bare, '-\[(?!:)|\\a').Value
    $foreign = $escape, $group, $other | Where-Object { $_ } | Select-Object -First 1
    if ($foreign) {
        Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: JavaScript, which checks -ExpectedPattern in the browser, has no '$foreign'. Upper and lower case never matter; ^ and `$ are the start and the end."
    }
    try { $null = [regex]::new($Pattern) }
    catch { Stop-UDTourCommand -Id 'Pattern' -Message "New-UDTourStep: the browser cannot read -ExpectedPattern '$Pattern'. $($_.Exception.InnerException.Message)" }
}
