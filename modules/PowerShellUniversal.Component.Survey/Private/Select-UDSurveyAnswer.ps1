function Select-UDSurveyAnswer {
    <#
    .SYNOPSIS
        Leaves of an app's data only what the form uses.
    .DESCRIPTION
        The browser shows its data to whoever opens its tools, and -Context is often a whole row or
        object. A field without fields of its own keeps text, numbers and lists of them, no objects.
    .PARAMETER Node
        The answers of one place; the rest is removed from it.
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
        [Parameter(Mandatory)][AllowEmptyCollection()][System.Text.Json.Nodes.JsonObject]$Node,
        [Parameter(Mandatory)][object[]]$Names,
        [string]$Place = ''
    )
    foreach ($key in @($Node.GetEnumerator() | ForEach-Object Key)) {
        $name = $key.EndsWith('-Comment') ? $key.Substring(0, $key.Length - 8) : $key
        $known = @(foreach ($set in $Names) { if ($set.ContainsKey($Place)) { , $set[$Place] } })
        $isNamed = [bool]@($known | Where-Object { $_.Contains($name) -or $_.Contains($key) }).Count
        if (-not $isNamed -and -not @($known | Where-Object { $_.Contains('*') }).Count) { $null = $Node.Remove($key); continue }
        $step = $isNamed ? $name : '*'
        $below = $Place ? "$Place/$step" : $step
        $value = $Node[$key]
        if ($value -is [System.Text.Json.Nodes.JsonObject]) {
            Select-UDSurveyAnswer -Node $value -Names $Names -Place $below
            if (-not $value.Count) { $null = $Node.Remove($key) }
        }
        elseif ($value -is [System.Text.Json.Nodes.JsonArray]) {
            for ($i = $value.Count - 1; $i -ge 0; $i--) {
                if ($value[$i] -isnot [System.Text.Json.Nodes.JsonObject]) { continue }
                # an entry of a repeating group keeps its place, also when nothing of it is left
                if (@($Names | Where-Object { $_.ContainsKey($below) }).Count) { Select-UDSurveyAnswer -Node $value[$i] -Names $Names -Place $below }
                else { $value.RemoveAt($i) }
            }
        }
    }
}
