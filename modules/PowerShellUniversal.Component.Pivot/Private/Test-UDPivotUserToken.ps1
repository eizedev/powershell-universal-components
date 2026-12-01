function Test-UDPivotUserToken {
    <#
    .SYNOPSIS
        Whether a token has the form New-UDPivotUserToken signs, and has not expired (with -Expired:
        has expired).
    .DESCRIPTION
        The one place that recognises the module's own token, by its header and claims alone: the
        algorithm, a typ and kid, an iss and a sub that New-UDPivotUserToken would sign
        (Private/Settings/UserToken.ps1), and an exp in whole seconds still ahead. It keeps no list of
        tokens, so it answers the same wherever PSU runs the caller, for the returned SecureString, a
        copy or its text. It does not check the signature: the module has no key here, and the answer
        only chooses the reader's message, never access. From its exp on, the server may refuse the
        token as expired, so it counts as any other token. Before exp, pivotkit-server's clock
        tolerance (auth.clockTolerance, 30 seconds by default) only lengthens what it accepts, so a
        refusal is not the expiry. Never throws, and leaves no record in $Error.
    .PARAMETER Token
        The -Token of the calling command.
    .PARAMETER Expired
        Whether the token has the form and its exp has passed: a token that signing it anew can replace.
    .EXAMPLE
        Test-UDPivotUserToken -Token $Bound['Token']
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([AllowNull()][object]$Token, [switch]$Expired)
    $text = if ($Token -is [securestring]) { [System.Net.NetworkCredential]::new('', $Token).Password } elseif ($Token -is [string]) { $Token } else { return $false }
    if ($text.Length -gt $Script:TokenMaxLength -or $text -cnotmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\z') { return $false }
    $parts = $text.Split('.')
    $header = ConvertFrom-UDPivotTokenPart -Part $parts[0]
    $claims = ConvertFrom-UDPivotTokenPart -Part $parts[1]
    if ($null -eq $header -or $null -eq $claims) { return $false }
    # each value is checked for its type first: a number or a list must not reach a pattern or a [string] parameter
    $form = $header['alg'] -is [string] -and $header['alg'] -ceq $Script:TokenAlgorithm -and
        $header['typ'] -is [string] -and $header['typ'] -cmatch $Script:TokenTypePattern -and
        $header['kid'] -is [string] -and $header['kid'] -cmatch $Script:TokenKeyIdPattern -and
        $claims['iss'] -is [string] -and $claims['iss'] -cmatch $Script:TokenIssuerPattern -and
        $claims['sub'] -is [string] -and (Test-UDPivotTokenSubject -Subject $claims['sub']) -and
        ($claims['exp'] -is [long] -or $claims['exp'] -is [int])
    if (-not $form) { return $false }
    $ahead = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() -lt [long]$claims['exp']
    if ($Expired) { -not $ahead } else { $ahead }
}
