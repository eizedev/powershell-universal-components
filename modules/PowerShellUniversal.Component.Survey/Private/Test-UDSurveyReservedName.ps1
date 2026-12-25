function Test-UDSurveyReservedName {
    <#
    .SYNOPSIS
        Whether a name of a field, row or column, or the value of an option, is one JavaScript keeps for itself.
    .DESCRIPTION
        SurveyJS keeps answers in objects under these names, and an object already holds something of its
        own under __proto__, constructor and prototype. SurveyJS reads "value|text", trims a name and drops
        a | in it. The browser has the same rule (Components/reserved.js). A list script carries this
        function's text with it (Register-UDSurveyEndpoint), so it uses no other function of the module.
    .PARAMETER Name
        The name; anything but text, or a list with one text, is none.
    .EXAMPLE
        Test-UDSurveyReservedName 'host'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Position = 0)][AllowNull()][AllowEmptyString()][AllowEmptyCollection()][object]$Name)

    while ($Name -is [System.Collections.IList] -and $Name.Count -eq 1) { $Name = $Name[0] }
    if ($Name -isnot [string]) { return $false }
    $Name -cmatch '^\s*(__proto__|constructor|prototype)\s*(\||\z)' -or ([regex]'\|').Replace($Name, '', 1).Trim() -cin '__proto__', 'constructor', 'prototype'
}
