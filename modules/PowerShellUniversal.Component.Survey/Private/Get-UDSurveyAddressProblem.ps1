function Get-UDSurveyAddressProblem {
    <#
    .SYNOPSIS
        Why a key of a definition that holds an address cannot be used, or nothing.
    .DESCRIPTION
        An address is a text; a logo and a picture may have one per language. Which addresses the form may
        load, the browser checks.
    .PARAMETER Key
        The key.
    .PARAMETER Value
        Its value, from ConvertFrom-Json -AsHashtable.
    .EXAMPLE
        Get-UDSurveyAddressProblem -Key 'logo' -Value @{ default = '/a.png' }
    .OUTPUTS
        System.String, or nothing when the key is sound or holds no address.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Key, [AllowNull()][object]$Value)

    $isTranslated = $Key -cin 'logo', 'imageLink'
    if (-not $isTranslated -and $Key -cnotin 'backgroundImage', 'url') { return }
    if ($null -eq $Value -or $Value -is [string]) { return }
    if ($isTranslated -and $Value -is [System.Collections.IDictionary] -and -not @($Value.Values | Where-Object { $_ -isnot [string] }).Count) { return }
    $isTranslated ? 'takes an address as text, or an object with one text per language' : 'takes an address as text'
}
