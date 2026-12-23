function Write-UDSurveyNameWarning {
    <#
    .SYNOPSIS
        Warns about names in the conditions of a -Definition that no field, computed value or answer has.
    .DESCRIPTION
        SurveyJS says nothing: such a condition is never true, and its field never appears. It is a
        warning only, since a trigger or a variable of SurveyJS may still bring the value.
    .PARAMETER Info
        Get-UDSurveyDefinitionInfo's result.
    .PARAMETER Context
        The answers to start with, as ConvertTo-UDSurveyContext gives them.
    .EXAMPLE
        Write-UDSurveyNameWarning -Info $info -Context $component.context
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][pscustomobject]$Info, [AllowNull()][AllowEmptyString()][string]$Context)

    $known = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    if ($Info.Names.ContainsKey('')) { $known.UnionWith([string[]]@($Info.Names[''])) }
    if ($Context) { $known.UnionWith([string[]]@((ConvertFrom-Json -InputObject $Context -AsHashtable).Keys)) }
    # SurveyJS's own values
    $known.UnionWith([string[]]('locale', 'pageno', 'pagecount', 'questioncount', 'self', 'panel', 'row', 'item', 'choice', 'survey', 'page', 'panelIndex', 'visiblePanelIndex', 'rowIndex', 'rowValue', 'rowName', 'rowTitle'))
    # texts in quotes may hold braces of their own
    $quoted = '''(?>(?:\\[''"]|[^''])*)''|"(?>(?:\\[''"]|[^"])*)"'
    # {panel.size} and {row.size} read the entry or row around the condition: any group or table may have the name
    $inside = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($set in $Info.Names.Values) { $inside.UnionWith($set) }
    $unknown = foreach ($expression in $Info.Expressions) {
        $text = $expression.Text -replace $quoted, "''"
        foreach ($match in [regex]::Matches($text, '\{#?(?:(?:parent|prev|next)?Panel|(?:prev|next)?Row)\.(?<name>[^{}]{1,200})\}', 'IgnoreCase')) {
            $name = $match.Groups['name'].Value.Trim()
            if (-not $inside.Contains($name) -and -not $inside.Contains((($name -split '[.\[]')[0] -replace '-(Comment|total)$'))) { '{0} ({1})' -f $match.Value.Trim('{', '}'), $expression.Path }
        }
        foreach ($name in Get-UDSurveyPlaceholder -Value $text) {
            $first = ($name -split '[.\[]')[0] -replace '-(Comment|total)$'
            if (-not $known.Contains($name) -and -not $known.Contains($first)) { '{0} ({1})' -f $name, $expression.Path }
        }
    }
    if ($unknown) { Write-Warning ('The definition reads answers the form does not have: {0}. Such a condition is never true.' -f (($unknown | Select-Object -Unique) -join ', ')) }
}
