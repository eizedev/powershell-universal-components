function Test-UDPivotHelpAddress {
    <#
    .SYNOPSIS
        Checks an address of the help's links ("Read more in the docs", "Documentation"): http, https,
        or a path relative to the page.
    .DESCRIPTION
        pivotkit-react makes a link only of such an address and drops any other (javascript:, data:,
        https:foo, //host, a colon in the first segment) without a word; here it is an error, so a typo
        shows when the app starts. A backslash anywhere is an error too, stricter than pivotkit-react.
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
    $trimmed = $text.Trim()
    # white space or a control character inside hides a scheme from the check below (java<newline>script:)
    if ($trimmed -match '[\s\p{Cc}]') { throw ('{0}: "{1}" holds white space or a control character.' -f $Name, $text) }
    # //host leaves the page's server without a scheme, and a browser reads \ as / (/\host); pivotkit-react drops both
    if ($trimmed.StartsWith('//') -or $text.Contains('\')) { throw ('{0}: "{1}" starts with // or holds a backslash; write https://... or a path on this server.' -f $Name, $text) }
    # pivotkit-react's own rule (linkable): an absolute address is http(s):// with a host; any other
    # address with a ":" before its first "/", "?" or "#" (https:foo, a_b:c) is no path, and it drops it
    if (($trimmed -match '^https?:' -and $trimmed -notmatch '^https?://[^/?#\s]') -or ($trimmed -notmatch '^https?:' -and $trimmed -match '^[^/?#]*:')) {
        throw ('{0}: "{1}" is no http or https address with a host, nor a path relative to the page.' -f $Name, $text)
    }
    $trimmed
}
