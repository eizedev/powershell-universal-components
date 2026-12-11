function Register-UDEChartEvent {
    <#
    .SYNOPSIS
        Registers New-UDEChart's event handlers with PSU and returns their props.
    .DESCRIPTION
        One registration per event: endpoints registered under the same id replace each other, so each
        event gets the id <chart id>-<event> (onClick, onSelect, onZoom, onLegendChange).
    .PARAMETER Bound
        New-UDEChart's $PSBoundParameters.
    .PARAMETER Id
        The chart's id (-Id, or the GUID New-UDEChart made).
    .PARAMETER Cmdlet
        New-UDEChart's $PSCmdlet, which PSU's Endpoint.Register takes.
    .EXAMPLE
        $events = Register-UDEChartEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable: onClick, onSelect, onZoom and onLegendChange, those given.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][AllowEmptyString()][string]$Id, [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet)
    $props = @{}
    foreach ($name in 'OnClick', 'OnSelect', 'OnZoom', 'OnLegendChange') {
        $endpoint = $Bound[$name]
        if ($endpoint) {
            $prop = 'o' + $name.Substring(1)
            $null = $endpoint.Register(('{0}-{1}' -f $Id, $prop), $Cmdlet)
            $props[$prop] = $endpoint
        }
    }
    $props
}
