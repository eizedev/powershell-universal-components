function Test-UDPivotTokenEmpty {
    <#
    .SYNOPSIS
        Whether -Token holds no token: nothing, an empty string or an empty SecureString.
    .DESCRIPTION
        A visitor who is not signed in, PSU's sign-in without SaveTokens, or a script block of -Token
        that returned nothing. The reader is then asked to sign in, and nothing is sent.
    .PARAMETER Token
        The token, as given or as a script block returned it.
    .EXAMPLE
        Test-UDPivotTokenEmpty -Token $Auth['Token']
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([AllowNull()][object]$Token)
    $null -eq $Token -or ($Token -is [string] -and $Token -eq '') -or ($Token -is [securestring] -and $Token.Length -eq 0)
}
