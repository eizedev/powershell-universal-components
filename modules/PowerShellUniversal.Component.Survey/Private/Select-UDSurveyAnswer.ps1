function Select-UDSurveyAnswer {
    <#
    .SYNOPSIS
        Leaves of an app's data only what the form uses.
    .DESCRIPTION
        The browser shows its data to whoever opens its tools, and -Context is often a whole row or
        object. A field without fields of its own keeps text, numbers and lists of them, no objects.
    .PARAMETER Node
        The answers of one place, or a list of them; the rest is removed from it.
    .PARAMETER Names
        Dictionaries of the names of a form (Get-UDSurveyDefinitionInfo: Names, Reads).
    .PARAMETER Place
        The place (Add-UDSurveyAnswerName).
    .EXAMPLE
        Select-UDSurveyAnswer -Node $context -Names $info.Names, $info.Reads
    .OUTPUTS
        None. Changes the node.
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][System.Text.Json.Nodes.JsonNode]$Node,
        [Parameter(Mandatory)][object[]]$Names,
        [string]$Place = ''
    )
    if ($Node -is [System.Text.Json.Nodes.JsonArray]) {
        $isPlace = [bool]@($Names | Where-Object { $_.ContainsKey($Place) }).Count
        for ($i = $Node.Count - 1; $i -ge 0; $i--) {
            $isObject = $Node[$i] -is [System.Text.Json.Nodes.JsonObject]
            # an entry of a repeating group keeps its place, also when nothing of it is left
            if ($isObject -and -not $isPlace) { $Node.RemoveAt($i) }
            elseif ($isObject -or $Node[$i] -is [System.Text.Json.Nodes.JsonArray]) { Select-UDSurveyAnswer -Node $Node[$i] -Names $Names -Place $Place }
        }
        return
    }
    foreach ($key in @($Node.GetEnumerator() | ForEach-Object Key)) {
        $name = $key.EndsWith('-Comment') ? $key.Substring(0, $key.Length - 8) : $key
        $known = @(foreach ($set in $Names) { if ($set.ContainsKey($Place)) { , $set[$Place] } })
        $isNamed = [bool]@($known | Where-Object { $_.Contains($name) -or $_.Contains($key) }).Count
        # an empty name stands for all, such as the rows of a matrix
        if (-not $isNamed -and -not @($known | Where-Object { $_.Contains('') }).Count) { $null = $Node.Remove($key); continue }
        $step = $isNamed ? $name : ''
        $below = $Place ? "$Place/$step" : $step
        $value = $Node[$key]
        if ($value -isnot [System.Text.Json.Nodes.JsonObject] -and $value -isnot [System.Text.Json.Nodes.JsonArray]) { continue }
        Select-UDSurveyAnswer -Node $value -Names $Names -Place $below
        if ($value -is [System.Text.Json.Nodes.JsonObject] -and -not $value.Count) { $null = $Node.Remove($key) }
    }
}
