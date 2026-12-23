function Register-UDSurveyEndpoint {
    <#
    .SYNOPSIS
        Registers New-UDSurvey's scripts with PSU and returns their props.
    .DESCRIPTION
        One registration per endpoint: endpoints registered under the same id replace each other, and
        the component's own id is taken by PSU, so each gets the id <survey id>-<prop>. PSU's page calls
        an endpoint by an address that ends with its id and leaves characters such as # as they are, so a
        character that is no letter, digit, dot or hyphen becomes its code.

        A list script is wrapped: an error it writes stops it (a failed list shows Retry instead of an
        empty list), only value and label leave the server, and the answer is JSON text, because PSU
        returns only the first of several strings. The text of the error goes to PSU's log: left to PSU,
        it would show the reader a message with it. So does a warning about rows whose value JavaScript
        keeps for itself: they are left out, and the rest of the list stays.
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
    $endpointId = [regex]::Replace($Id, '[^A-Za-z0-9.-]', { param($match) '_{0:x}_' -f [int][char]$match.Value })
    foreach ($name in 'OnValidateStep', 'OnStepChange', 'OnFinish') {
        $endpoint = $Bound[$name]
        if (-not $endpoint) { continue }
        if ($name -eq 'OnFinish') { $endpoint = ConvertTo-UDSurveyFinishEndpoint -Endpoint $endpoint }
        $prop = 'o' + $name.Substring(1)
        $null = $endpoint.Register("$endpointId-$prop", $Cmdlet)
        $props[$prop] = $endpoint
    }
    $quote = { param($text) "'" + [System.Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($text) + "'" }
    $lists = foreach ($entry in $List) {
        $prop = 'loadOptions{0}' -f @($props.Keys -like 'loadOptions*').Count
        [Endpoint]$endpoint = [scriptblock]::Create(@"
`$ErrorActionPreference = 'Stop'
try {
# PSU 2026.2 hands it over in a collection, whose own member Item hides the entry of a repeating group
`$EventData = @(`$EventData)[0]
function Test-UDSurveyReservedName {${function:Test-UDSurveyReservedName}}
function ConvertTo-UDSurveyOption {${function:ConvertTo-UDSurveyOption}}
`$udSurveyRows = @(& {
$($entry.List.Script)
})
`$udSurveyLeftOut = [System.Collections.Generic.List[object]]::new()
ConvertTo-Json -InputObject @(ConvertTo-UDSurveyOption -Option `$udSurveyRows -ValueProperty $(& $quote $entry.List.ValueProperty) -LabelProperty $(& $quote $entry.List.LabelProperty) -LeftOut `$udSurveyLeftOut) -Depth 3 -Compress
if (`$udSurveyLeftOut.Count -and (Get-Command -Name Write-PSULog -ErrorAction Ignore)) {
    `$null = Write-PSULog -Level Warning -Feature App -Message ('New-UDSurvey {0}, list of {1}: leaves out {2} options with the value __proto__, constructor or prototype' -f $(& $quote $Id), $(& $quote $entry.Field), `$udSurveyLeftOut.Count)
}
}
catch {
    if (-not (Get-Command -Name Write-PSULog -ErrorAction Ignore)) { throw }
    Write-PSULog -Level Error -Feature App -Message ('New-UDSurvey {0}, list of {1}: {2}' -f $(& $quote $Id), $(& $quote $entry.Field), `$_)
    '{"type":"error","errorRecords":[]}'
}
"@)
        $null = $endpoint.Register("$endpointId-$prop", $Cmdlet)
        $props[$prop] = $endpoint
        [ordered]@{ field = $entry.Field; group = $entry.Group; prop = $prop; dependsOn = $entry.DependsOn; itemDependsOn = $entry.ItemDependsOn }
    }
    # JSON text keeps the field names as they are written
    $props.lists = ConvertTo-Json -InputObject @($lists) -Depth 4 -Compress
    $props
}
