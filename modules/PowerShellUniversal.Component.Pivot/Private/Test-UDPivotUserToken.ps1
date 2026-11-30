function Test-UDPivotUserToken {
    <#
    .SYNOPSIS
        Whether a token is one New-UDPivotUserToken returned in this runspace, and has not expired.
    .DESCRIPTION
        Only the SecureString New-UDPivotUserToken returned counts: its text, a copy, or a token of
        another runspace is not recognised and counts as any other token. From its exp on, the
        server may refuse it as expired, and a new page signs a new one: then it counts as any
        other token too. Before exp, pivotkit-server's clock tolerance (auth.clockTolerance, 30
        seconds by default) only lengthens what it accepts, so a refusal is not the expiry.
    .PARAMETER Token
        The -Token of the calling command.
    .EXAMPLE
        Test-UDPivotUserToken -Token $Bound['Token']
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([AllowNull()][object]$Token)
    if ($Token -isnot [securestring]) { return $false }
    $expires = $null
    $Script:UserTokens.TryGetValue($Token, [ref]$expires) -and [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() -lt [long]$expires
}
