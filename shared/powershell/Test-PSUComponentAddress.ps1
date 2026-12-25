function Test-PSUComponentAddress {
    <#
    .SYNOPSIS
        Whether a text is a web address -AllowedUrl can take: http or https with a host, nothing after ? or #.
    .PARAMETER Address
        The address.
    .EXAMPLE
        Test-PSUComponentAddress 'https://cmdb.example.com/api/'
    .OUTPUTS
        System.Boolean: $true, or an error that says what is wrong.
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory, Position = 0)][string]$Address)

    $uri = $null
    if (-not [uri]::TryCreate($Address, 'Absolute', [ref]$uri) -or $uri.Scheme -notin 'http', 'https' -or $uri.Query -or $uri.Fragment -or $uri.UserInfo) {
        # neither the user name and password an address may hold, nor what stands after ? or #, such as a key;
        # with an @ after the ? it is open which of the two that is
        $shown = $Address -replace '(?s)^([a-z][a-z0-9+.-]*://)?[^?#]*[?#].*@.*$', '$1***' -replace '(?s)^([a-z][a-z0-9+.-]*://)?.*@', '$1***@' -replace '(?s)([?#]).*$', '$1***'
        throw ('"{0}" is no address -AllowedUrl can take. Give the beginning of the allowed addresses, e.g. https://cmdb.example.com/api/.' -f $shown)
    }
    $true
}
