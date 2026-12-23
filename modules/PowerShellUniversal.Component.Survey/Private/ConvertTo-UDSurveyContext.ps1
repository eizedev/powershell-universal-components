function ConvertTo-UDSurveyContext {
    <#
    .SYNOPSIS
        -Context as JSON text: PSU would change the case of the field names inside an object.
    .DESCRIPTION
        With -Info only what the form uses leaves the server.
    .PARAMETER Context
        Answers by field name: a hashtable, an object, a DataRow, or JSON text of a saved draft.
    .PARAMETER Info
        Get-UDSurveyDefinitionInfo's result.
    .EXAMPLE
        ConvertTo-UDSurveyContext @{ host = 'srv1' }
    .OUTPUTS
        System.String, or $null without a context.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Position = 0)][AllowNull()][object]$Context, [pscustomobject]$Info)

    if ($null -eq $Context -or ($Context -is [string] -and [string]::IsNullOrWhiteSpace($Context))) { return $null }
    if ($Context -is [string]) {
        $json = $Context
    }
    else {
        $only = $null
        if ($Info) {
            $only = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
            foreach ($set in $Info.Names, $Info.Reads) { if ($set.ContainsKey('')) { $only.UnionWith($set['']) } }
        }
        $values = ConvertTo-UDSurveyValue $Context -Only $only
        if ($values -isnot [System.Collections.IDictionary]) { Stop-UDSurvey -Id 'Context' -Message ('-Context takes a hashtable or an object with the field names as keys, not {0}.' -f $Context.GetType().Name) }
        $json = ConvertTo-Json -InputObject $values -Depth 30 -Compress
    }
    $node = ConvertFrom-UDSurveyJson -Json $json -Id 'Context' -Name '-Context' -IsData
    if ($Info) { Select-UDSurveyAnswer -Node $node -Names $Info.Names, $Info.Reads }
    $node.ToJsonString()
}
