function Register-UDSurveyEndpoint {
    <#
    .SYNOPSIS
        Registers New-UDSurvey's scripts with PSU and returns their props.
    .DESCRIPTION
        One registration per endpoint: endpoints registered under the same id replace each other, and
        the component's own id is taken by PSU, so each gets the id <survey id>-<prop>.

        A list script is wrapped: an error it writes stops it (a failed list shows Retry instead of an
        empty list), only value and label leave the server, and the answer is JSON text, because PSU
        returns only the first of several strings.
    .PARAMETER Bound
        New-UDSurvey's $PSBoundParameters.
    .PARAMETER List
        Resolve-UDSurveyList's objects.
    .PARAMETER Id
        The survey's id.
    .PARAMETER Cmdlet
        New-UDSurvey's $PSCmdlet, which PSU's Endpoint.Register takes.
    .EXAMPLE
        $props = Register-UDSurveyEndpoint -Bound $PSBoundParameters -List $lists -Id $Id -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable: the props of the endpoints, and "lists" with what each list depends on.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$Bound,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$List,
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet
    )
    $props = @{}
    foreach ($name in 'OnValidateStep', 'OnStepChange', 'OnFinish') {
        $endpoint = $Bound[$name]
        if (-not $endpoint) { continue }
        $prop = 'o' + $name.Substring(1)
        $null = $endpoint.Register("$Id-$prop", $Cmdlet)
        $props[$prop] = $endpoint
    }
    $quote = { param($text) "'" + [System.Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($text) + "'" }
    $lists = foreach ($entry in $List) {
        $prop = 'loadOptions{0}' -f @($props.Keys -like 'loadOptions*').Count
        [Endpoint]$endpoint = [scriptblock]::Create(@"
`$ErrorActionPreference = 'Stop'
function ConvertTo-UDSurveyOption {${function:ConvertTo-UDSurveyOption}}
`$udSurveyRows = @(& {
$($entry.List.Script)
})
ConvertTo-Json -InputObject @(ConvertTo-UDSurveyOption -Option `$udSurveyRows -ValueProperty $(& $quote $entry.List.ValueProperty) -LabelProperty $(& $quote $entry.List.LabelProperty)) -Depth 3 -Compress
"@)
        $null = $endpoint.Register("$Id-$prop", $Cmdlet)
        $props[$prop] = $endpoint
        [ordered]@{ field = $entry.Field; group = $entry.Group; prop = $prop; dependsOn = $entry.DependsOn; itemDependsOn = $entry.ItemDependsOn }
    }
    # JSON text keeps the field names as they are written
    $props.lists = ConvertTo-Json -InputObject @($lists) -Depth 4 -Compress
    $props
}
