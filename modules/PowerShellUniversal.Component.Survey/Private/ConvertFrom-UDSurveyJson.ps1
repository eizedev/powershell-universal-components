function ConvertFrom-UDSurveyJson {
    <#
    .SYNOPSIS
        Reads the JSON object an app author gives. Comments and trailing commas are allowed.
    .DESCRIPTION
        The browser gets what was read here, written anew, so both sides see the same object. Dates stay
        the text they are, and the keys keep their order and case. A key JavaScript keeps for itself
        (Test-UDSurveyReservedName) is an error.
    .PARAMETER Json
        The JSON text.
    .PARAMETER Id
        The error id (Stop-UDSurvey) for text that is no JSON object.
    .PARAMETER Name
        What the text is, for messages.
    .EXAMPLE
        (ConvertFrom-UDSurveyJson -Json '{"host":"srv1"}' -Id Context -Name '-Context').ToJsonString()
    .OUTPUTS
        System.Text.Json.Nodes.JsonObject
    #>
    [CmdletBinding()]
    [OutputType([System.Text.Json.Nodes.JsonObject])]
    param([Parameter(Mandatory)][string]$Json, [Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][string]$Name)

    $options = [System.Text.Json.JsonDocumentOptions]@{ AllowTrailingCommas = $true; CommentHandling = 'Skip'; MaxDepth = 100 }
    try {
        $node = [System.Text.Json.Nodes.JsonNode]::Parse($Json, $null, $options)
        # .NET notices a key that stands twice only when it reads the object
        $parts = [System.Collections.Generic.Stack[object]]::new()
        $parts.Push($node)
        $keys = [System.Collections.Generic.HashSet[string]]::new()
        while ($parts.Count) {
            $part = $parts.Pop()
            if ($part -is [System.Text.Json.Nodes.JsonObject]) { foreach ($pair in $part.GetEnumerator()) { $null = $keys.Add($pair.Key); $parts.Push($pair.Value) } }
            elseif ($part -is [System.Text.Json.Nodes.JsonArray]) { foreach ($entry in $part.GetEnumerator()) { $parts.Push($entry) } }
        }
        # half a character, such as a lone \ud800, shows only when it is written
        if ($node) { $null = $node.ToJsonString() }
    }
    catch { Stop-UDSurvey -Id $Id -Message ('{0} is not valid JSON: {1}' -f $Name, $_.Exception.GetBaseException().Message) }
    if ($node -isnot [System.Text.Json.Nodes.JsonObject]) { Stop-UDSurvey -Id $Id -Message ('{0} must be a JSON object.' -f $Name) }
    foreach ($key in $keys) { if (Test-UDSurveyReservedName $key) { Stop-UDSurvey -Id $Id -Message ('{0} has the key "{1}", which JavaScript keeps for itself. Use another name.' -f $Name, $key) } }
    # as one object: PowerShell would hand on its keys one by one
    , $node
}
