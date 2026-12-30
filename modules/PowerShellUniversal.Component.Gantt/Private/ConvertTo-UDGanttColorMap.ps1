function ConvertTo-UDGanttColorMap {
    <#
    .SYNOPSIS
        The list the chart reads for -ColorMap, with a warning about names no type has.
    .PARAMETER ColorMap
        The dictionary the app gave: a type with one colour, or with two (light, dark).
    .PARAMETER Types
        The types of -Types as the chart gets them.
    .PARAMETER Tasks
        The tasks as the chart gets them.
    .PARAMETER Later
        More tasks load later. Their types are unknown here, so names are checked only when -Types names the types.
    #>
    [CmdletBinding()]
    [OutputType([object[]])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$ColorMap,
        [AllowNull()][AllowEmptyCollection()][object[]]$Types,
        [AllowNull()][AllowEmptyCollection()][object[]]$Tasks,
        [switch]$Later
    )
    $known = if ($Types.Count -or -not $Later) { @($Types.name) + @($Tasks.type) }
    , (ConvertTo-PSUComponentColorMap -ColorMap $ColorMap -Known $known -Command 'New-UDGantt' -Kind 'type', 'types')
}
