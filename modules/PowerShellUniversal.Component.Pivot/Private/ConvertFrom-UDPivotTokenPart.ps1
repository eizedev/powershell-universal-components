function ConvertFrom-UDPivotTokenPart {
    <#
    .SYNOPSIS
        The JSON object of a token's header or claims (base64url), as a hashtable, or $null.
    .DESCRIPTION
        For Test-UDPivotUserToken. Anything that is not base64url of a JSON object gives $null. Never
        throws and leaves no record in $Error: the text may come from anywhere.
    .PARAMETER Part
        The first or second part of a JWT, between the dots.
    .EXAMPLE
        ConvertFrom-UDPivotTokenPart -Part $parts[1]
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([AllowEmptyString()][string]$Part)
    # base64url without padding: a length of 4n+1 is never valid and would throw below
    if ($Part.Length % 4 -eq 1 -or $Part -cnotmatch '^[A-Za-z0-9_-]+\z') { return $null }
    $base64 = $Part.Replace('-', '+').Replace('_', '/') + ('=' * ((4 - $Part.Length % 4) % 4))
    try {
        $value = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($base64)) | ConvertFrom-Json -AsHashtable -ErrorAction Stop
    }
    catch {
        Remove-UDPivotErrorRecord -ErrorRecord $_
        return $null
    }
    if ($value -is [hashtable]) { $value } else { $null }
}
