function ConvertTo-UDSurveyContext {
    <#
    .SYNOPSIS
        -Context as JSON text: PSU would change the case of the field names inside an object.
    .PARAMETER Context
        Answers by field name: a hashtable, an object, a DataRow, or JSON text of a saved draft.
    .EXAMPLE
        ConvertTo-UDSurveyContext @{ host = 'srv1' }
    .OUTPUTS
        System.String, or $null without a context.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Context)

    if ($null -eq $Context -or ($Context -is [string] -and [string]::IsNullOrWhiteSpace($Context))) { return $null }
    if ($Context -is [string]) {
        try { $parsed = ConvertFrom-Json -InputObject $Context -AsHashtable }
        catch { Stop-UDSurvey -Id 'Context' -Message ('-Context is not valid JSON: {0}' -f $_.Exception.Message) }
        if ($parsed -isnot [System.Collections.IDictionary]) { Stop-UDSurvey -Id 'Context' -Message '-Context must be a JSON object with the field names as keys.' }
        return $Context
    }
    $values = ConvertTo-UDSurveyValue $Context
    if ($values -isnot [System.Collections.IDictionary]) { Stop-UDSurvey -Id 'Context' -Message ('-Context takes a hashtable or an object with the field names as keys, not {0}.' -f $Context.GetType().Name) }
    ConvertTo-Json -InputObject $values -Depth 30 -Compress
}
