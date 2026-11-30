function Test-UDPivotUserToken {
    <#
    .SYNOPSIS
        Whether a token is one New-UDPivotUserToken returned in this runspace.
    .DESCRIPTION
        Only the SecureString New-UDPivotUserToken returned counts: its text, a copy, or a token of
        another runspace is not recognised and counts as any other token.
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
    $value = $null
    $Script:UserTokens.TryGetValue($Token, [ref]$value)
}
