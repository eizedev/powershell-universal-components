function Get-UDSurveyKeyProblem {
    <#
    .SYNOPSIS
        Why the value of a key of a definition cannot be used, or nothing.
    .DESCRIPTION
        An address is a text; a logo and a picture may have one per language. Which addresses the form may
        load, the browser checks. A colour or size loads nothing. A name, and the value of an option, a
        row or a column, is none JavaScript keeps for itself. Components/definition.js and reserved.js
        have the same rules for the browser.
    .PARAMETER Key
        The key.
    .PARAMETER Value
        Its value, from ConvertFrom-Json -AsHashtable.
    .EXAMPLE
        Get-UDSurveyKeyProblem -Key 'logo' -Value @{ default = '/a.png' }
    .OUTPUTS
        System.String, or nothing when the value is sound.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Key, [AllowNull()][object]$Value)

    if ($Key -cin 'name', 'value', 'valueName', 'valuePropertyName', 'keyName', 'setToName', 'fromName' -and (Test-UDSurveyReservedName $Value)) { return 'JavaScript keeps the name "{0}" for itself. Use another one' -f @($Value)[0] }
    if ($Key -match '(color|width|height|size)$' -and (ConvertTo-Json -InputObject $Value -Depth 100 -Compress) -match '(url|image|image-set|src|cross-fade)\s*\(|\\') { return 'takes a colour or a size, without an address' }
    $isTranslated = $Key -cin 'logo', 'imageLink'
    if (-not $isTranslated -and $Key -cnotin 'backgroundImage', 'url') { return }
    if ($null -eq $Value -or $Value -is [string]) { return }
    if ($isTranslated -and $Value -is [System.Collections.IDictionary] -and -not @($Value.Values | Where-Object { $_ -isnot [string] }).Count) { return }
    $isTranslated ? 'takes an address as text, or an object with one text per language' : 'takes an address as text'
}
