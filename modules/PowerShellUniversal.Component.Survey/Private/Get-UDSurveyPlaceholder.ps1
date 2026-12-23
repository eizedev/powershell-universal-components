function Get-UDSurveyPlaceholder {
    <#
    .SYNOPSIS
        What the texts, addresses and conditions of a definition read in braces: {site}, {disks[0].size}.
    .DESCRIPTION
        Without what is read from the same entry ({panel.size}), the same row, or the form itself
        ({survey.title}). Braces around more than 200 characters or 10 parts are no name but text, such as
        a piece of code in an html element.
    .PARAMETER Value
        The definition or a part of it, from ConvertFrom-Json -AsHashtable.
    .EXAMPLE
        Get-UDSurveyPlaceholder -Value @{ title = 'Hello {name}' }
    .OUTPUTS
        System.String for each one, without the braces.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([AllowNull()][object]$Value)

    if ($Value -is [string]) {
        foreach ($match in [regex]::Matches($Value, '\{[#$\-]?(?<name>[^{}]{1,200})\}')) {
            $name = $match.Groups['name'].Value.Trim()
            if ($name -and ($name -split '[.\[]').Count -le 10 -and $name -notmatch '^(panel|parentPanel|prevPanel|nextPanel|row|prevRow|nextRow|item|choice|survey|page)[.\[]') { $name }
        }
    }
    elseif ($Value -is [System.Collections.IDictionary]) { foreach ($part in $Value.Values) { Get-UDSurveyPlaceholder -Value $part } }
    elseif ($Value -is [System.Collections.IList]) { foreach ($part in $Value) { Get-UDSurveyPlaceholder -Value $part } }
}
