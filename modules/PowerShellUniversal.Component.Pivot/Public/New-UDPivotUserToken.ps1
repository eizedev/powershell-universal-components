function New-UDPivotUserToken {
    <#
    .SYNOPSIS
        Signs a short-lived pivotkit token for the user signed in to PowerShell Universal, for -Token of
        Invoke-UDPivotReport -Engine Rest, Get-UDPivotSource and New-UDPivotReport -Uri -Source.
    .DESCRIPTION
        Opt-in: a pivotkit-server (0.3.0 or later) accepts these tokens only when its operator added
        PSU as an issuer (auth.externalIssuers) with the public key of the pair; PSU keeps the private
        key as a secret. The server checks the signature, the issuer, the type, the key's ID and the
        lifetime, and gives the token at most the scopes and profiles the issuer's entry allows.

        The token is a JWT signed with Ed25519 (EdDSA):
        header { alg: EdDSA, kid: -KeyId, typ: -Type }, claims { iss: -Issuer, sub: the user, jti: 32
        random hex digits, iat: now, exp: now + -Minutes, scope: -Scope, profile: -ProfileName }.
        pivotkit-server refuses a token whose exp - iat is above the issuer's maxMinutes (default 60),
        and one whose iat is more than its clock tolerance (default 30 seconds) ahead of its own clock.

        The user name becomes sub in Unicode NFC: 1 to 256 characters, no spaces, control, format,
        private-use or unassigned characters. A name the server would refuse is refused here.

        Each signature is verified with the key's own public key before the token is returned. The key
        never reaches an error message, a stream or the output. The decoded key bytes are
        cleared after signing; the key's text stays in memory as long as the caller's secret does
        (.NET strings cannot be cleared). Each call signs a new token; nothing is kept. A token works
        until it expires, on every pivotkit-server that trusts the key: there is no way to revoke it
        earlier, so keep -Minutes short and send it only to the -Uri of your script.
    .PARAMETER PrivateKey
        The issuer's Ed25519 private key in PKCS#8 PEM (-----BEGIN PRIVATE KEY-----), or its base64
        alone, as a string or SecureString - a PSU secret ($Secret:PivotkitSigningKey). Never a literal
        in a script.
    .PARAMETER KeyId
        The key's ID, as the issuer's entry names it (auth.externalIssuers[].keys[].kid): letters,
        digits, ".", "_" and "-", at most 64.
    .PARAMETER UserName
        The person the token is for. Default: $User of the caller, the signed-in user of the app or the
        endpoint. Pass $User when the call runs in a script block or function defined in the app
        script, which does not see it. Never a name a reader can set (a text box, a query string): the
        token is that person's on the server.
    .PARAMETER Issuer
        The issuer's name, as the entry names it (auth.externalIssuers[].issuer). Default: psu.
    .PARAMETER Type
        The tokens' type, as the entry names it (auth.externalIssuers[].typ). Default: psu+jwt.
    .PARAMETER ProfileName
        A profile of the entry's profiles. Without it the server gives the entry's profile, else
        auth.defaultProfile.
    .PARAMETER Scope
        Scopes to ask for, cut by the server to the entry's scopes. Without it the token gets exactly
        the entry's scopes: pass the scopes the call needs. An empty list is refused, since it would
        mean every scope of the entry.
    .PARAMETER Minutes
        The token's lifetime, from 1 to 1440 minutes; at most the entry's maxMinutes. Default: 5.
    .EXAMPLE
        # an endpoint with authentication: the report from a pivotkit-server, signed in as the caller
        New-PSUEndpoint -Url '/reports/tickets' -Authentication -Endpoint {
            Import-Module PowerShellUniversal.Component.Pivot
            $token = New-UDPivotUserToken -PrivateKey $Secret:PivotkitSigningKey -KeyId 'psu-2026-11' -Scope 'pivotkit:rest'
            $bytes = Invoke-UDPivotReport -Engine Rest -Uri 'https://reports.example.com/api/v1' -Token $token -Source 'tickets' -View $view -Format html
            New-PSUApiResponse -Data $bytes -ContentType 'text/html; charset=utf-8'
        }
    .EXAMPLE
        # in an app's event handler, with a profile and a scope of the issuer's entry
        $token = New-UDPivotUserToken -UserName $User -PrivateKey $Secret:PivotkitSigningKey -KeyId 'psu-2026-11' -ProfileName 'staff' -Scope 'pivotkit:rest' -Minutes 2
    .OUTPUTS
        System.Security.SecureString
    .LINK
        https://powershell-universal-components.eize.dev/pivot/server-sign-in/
    #>
    # Signs a token in memory; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([securestring])]
    param(
        [Parameter(Mandatory)][AllowNull()][object]$PrivateKey,
        [Parameter(Mandatory)][ValidateScript({ $_ -match $Script:TokenKeyIdPattern }, ErrorMessage = '-KeyId "{0}": letters, digits, ".", "_" and "-", at most 64, as the issuer''s entry names the key.')][string]$KeyId,
        [AllowNull()][AllowEmptyString()][string]$UserName,
        [ValidateScript({ $_ -cmatch $Script:TokenIssuerPattern -and $_ -cne $Script:TokenServerIssuer }, ErrorMessage = '-Issuer "{0}": printable without spaces, at most 200 characters, and never pivotkit-server''s own name.')][string]$Issuer = 'psu',
        [ValidateScript({ $_ -cmatch $Script:TokenTypePattern -and $_ -cne $Script:TokenServerType }, ErrorMessage = '-Type "{0}": a type such as psu+jwt, and never pivotkit-server''s own pivotkit+jwt.')][string]$Type = 'psu+jwt',
        [ValidateScript({ $_ -cmatch $Script:TokenProfilePattern }, ErrorMessage = '-ProfileName "{0}": a profile''s name as policy.profiles of the server names it.')][string]$ProfileName,
        [ValidateNotNullOrEmpty()][ValidateScript({ $_ -cmatch $Script:TokenScopePattern }, ErrorMessage = '-Scope "{0}": one word per scope, without spaces.')][string[]]$Scope,
        [ValidateScript({ $_ -ge 1 -and $_ -le $Script:TokenMaxMinutes }, ErrorMessage = '-Minutes {0}: from 1 to 1440, and at most the issuer''s maxMinutes.')][int]$Minutes = $Script:TokenDefaultMinutes
    )
    # -ErrorVariable gets the error itself, not each step it took through the module
    $errorMark = Get-UDPivotErrorMark -Cmdlet $PSCmdlet
    trap { Reset-UDPivotErrorVariable -Mark $errorMark; throw $_ }

    if (-not $PSBoundParameters.ContainsKey('UserName')) { $UserName = [string]$PSCmdlet.SessionState.PSVariable.GetValue('User') }
    if ([string]::IsNullOrWhiteSpace($UserName)) { throw 'New-UDPivotUserToken: no signed-in user ($User is empty). Turn on authentication for the app or the endpoint, or pass -UserName.' }
    # compared in NFC by the server: one person written with composed or decomposed letters is one identity
    # Normalize throws for a lone surrogate, which the server refuses as well: an empty subject is refused below
    $subject = try { $UserName.Normalize([System.Text.NormalizationForm]::FormC) } catch [System.ArgumentException] { Remove-UDPivotErrorRecord -ErrorRecord $_; '' }
    if (-not (Test-UDPivotTokenSubject -Subject $subject)) {
        throw '-UserName: pivotkit-server takes a user name of 1 to 256 characters without spaces, control or invisible characters; pass a form of the name that has none (for example the e-mail address or the account name).'
    }

    $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $claims = [ordered]@{ iss = $Issuer; sub = $subject; jti = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(16)).ToLowerInvariant(); iat = $now; exp = $now + 60 * $Minutes }
    if ($Scope) { $claims['scope'] = @($Scope) -join ' ' }
    if ($ProfileName) { $claims['profile'] = $ProfileName }
    $header = [ordered]@{ alg = 'EdDSA'; kid = $KeyId; typ = $Type }
    $base64Url = { param([byte[]]$Bytes) [Convert]::ToBase64String($Bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
    $signingInput = '{0}.{1}' -f (& $base64Url ([System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $header -Compress)))), (& $base64Url ([System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $claims -Compress))))
    $signature = New-UDPivotTokenSignature -PrivateKey $PrivateKey -Message ([System.Text.Encoding]::ASCII.GetBytes($signingInput))
    $token = '{0}.{1}' -f $signingInput, (& $base64Url $signature)
    if ($token.Length -gt $Script:TokenMaxLength) { throw ('New-UDPivotUserToken: the token has {0} characters, more than the {1} pivotkit-server takes; use a shorter user name, fewer scopes or a shorter -KeyId.' -f $token.Length, $Script:TokenMaxLength) }
    [System.Net.NetworkCredential]::new('', $token).SecurePassword
}
