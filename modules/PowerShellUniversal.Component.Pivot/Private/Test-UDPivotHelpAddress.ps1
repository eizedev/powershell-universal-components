function Test-UDPivotHelpAddress {
    <#
    .SYNOPSIS
        Checks an address of the help's links ("Read more in the docs", "Documentation"): http, https,
        or a path relative to the page.
    .DESCRIPTION
        pivotkit-react makes a link only of such an address and drops any other (javascript:, data:,
        //host, a backslash) without a word; here it is an error, so a typo shows when the app starts.
    .PARAMETER Address
        The address, a string or a [uri].
    .PARAMETER Name
        Where the address came from, for the error message.
    .EXAMPLE
        Test-UDPivotHelpAddress -Address 'https://intranet.example/reports/' -Name '-HelpDocs'
    .OUTPUTS
        System.String, the address as given.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param(
        [AllowNull()][object]$Address,
        [Parameter(Mandatory)][string]$Name
    )
    $text = if ($Address -is [uri]) { $Address.OriginalString } elseif ($Address -is [string]) { $Address } else { $null }
    if ([string]::IsNullOrWhiteSpace($text)) { throw ('{0}: expected an address.' -f $Name) }
    # white space or a control character inside hides a scheme from the check below (java<newline>script:)
    if ($text.Trim() -match '[\s\p{Cc}]') { throw ('{0}: "{1}" holds white space or a control character.' -f $Name, $text) }
    # //host leaves the page's server without a scheme, and a browser reads \ as / (/\host); pivotkit-react drops both
    if ($text.Trim().StartsWith('//') -or $text.Contains('\')) { throw ('{0}: "{1}" starts with // or holds a backslash; write https://... or a path on this server.' -f $Name, $text) }
    # a scheme is letters, digits, "+", "-" or "." before the first ":" (RFC 3986); without one the address is relative
    $scheme = [regex]::Match($text.Trim(), '^([A-Za-z][A-Za-z0-9+.-]*):')
    if ($scheme.Success -and $scheme.Groups[1].Value -notin 'http', 'https') {
        throw ('{0}: "{1}" is no http or https address, nor one relative to the page.' -f $Name, $text)
    }
    $text.Trim()
}
