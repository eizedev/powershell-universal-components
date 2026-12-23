function ConvertTo-UDSurveyDefinitionText {
    <#
    .SYNOPSIS
        -Definition as JSON text.
    .PARAMETER Definition
        JSON text, its lines as Get-Content gives them, a hashtable or an object.
    .EXAMPLE
        ConvertTo-UDSurveyDefinitionText @{ elements = @(@{ type = 'text'; name = 'host' }) }
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][AllowEmptyCollection()][AllowEmptyString()][object]$Definition)

    if (-not @(@($Definition) | Where-Object { $_ -isnot [string] }).Count) {
        $text = @($Definition) -join "`n"
        if ([string]::IsNullOrWhiteSpace($text)) { Stop-UDSurvey -Id 'DefinitionJson' -Message 'The definition is empty.' }
        return $text
    }
    if ($Definition -isnot [System.Collections.IDictionary] -and $Definition -isnot [System.Management.Automation.PSCustomObject]) {
        Stop-UDSurvey -Id 'DefinitionJson' -Message ('-Definition takes JSON text, the lines of Get-Content, a hashtable or an object, not {0}.' -f $Definition.GetType().Name)
    }
    # a warning means that levels are cut off, for example of an object that holds itself
    try { ConvertTo-Json -InputObject $Definition -Depth 100 -Compress -WarningAction Stop 3>$null }
    catch { Stop-UDSurvey -Id 'DefinitionJson' -Message 'The definition cannot be written as JSON: it has more than 100 levels, or an object holds itself.' }
}
