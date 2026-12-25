function Format-HelpText {
    <#
    .SYNOPSIS
        Turns the text of a command's help into Markdown.
    .DESCRIPTION
        Parameter names and values become code and addresses become links. A list that follows a line of
        text gets a blank line before it (comment-based help writes "... they use:" directly above
        "- line, ..."). A placeholder such as <Name> is escaped: a browser takes it for an HTML tag and
        shows nothing.
    .PARAMETER Text
        The help text.
    .EXAMPLE
        Format-HelpText 'A condition reads $Context.<field>, see -VisibleIf.'
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowEmptyString()][string]$Text)

    $out = [System.Collections.Generic.List[string]]::new()
    $previous = ''
    foreach ($line in ($Text -split '\r?\n')) {
        if ($line -match '^\s*- ' -and $previous.Trim() -and $previous -notmatch '^\s*- |^\s{2,}\S') { $out.Add('') }
        # -Name (a parameter) as code; not inside words like Invoke-RestMethod or ranges like 0-100
        $line = $line -replace '(?<![\w`/-])(-[A-Z][A-Za-z]*)\b', '`$1`'
        # PowerShell's escape for a new line, as code (a lone backtick would start a code span)
        $line = $line -replace '(?<![\w`])`n\b', '`` `n ``'
        # an address as a link, unless a part of it is a placeholder; a quote after it is not part of it
        $line = $line -replace '(?<![<(\w])(https?://[^\s)]+[^\s).,;''])', { $_.Value.Contains('<') ? $_.Value : "<$($_.Value)>" }
        $line = $line -replace '\((https?://[^\s)<]+)\)', '(<$1>)'
        # every other < outside code
        $line = $line -replace '(`+).*?\1|<(?!https?://[^\s<>]+>)', { $_.Value -eq '<' ? '&lt;' : $_.Value }
        $out.Add($line)
        $previous = $line
    }
    $out -join "`n"
}
