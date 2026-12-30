function Register-PSUComponentEvent {
    <#
    .SYNOPSIS
        Registers a component's endpoints with PSU and returns their props.
    .DESCRIPTION
        One registration per endpoint: endpoints registered under the same id replace each other, and
        the component's own id is taken by PSU, so each gets the id <component id>-<prop>.
    .PARAMETER Bound
        The $PSBoundParameters of the component's New-UD* command.
    .PARAMETER Id
        The component's id.
    .PARAMETER Cmdlet
        The command's $PSCmdlet, which PSU's Endpoint.Register takes.
    .PARAMETER Name
        The [Endpoint] parameters to register; those not given are left out.
    .EXAMPLE
        $endpoints = Register-PSUComponentEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet -Name 'OnClick', 'DetailContent'
    .OUTPUTS
        System.Collections.Hashtable: the props of the endpoints given.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet, [Parameter(Mandatory)][string[]]$Name)
    $props = @{}
    foreach ($parameter in $Name) {
        $endpoint = $Bound[$parameter]
        if ($endpoint) {
            $prop = ConvertTo-PSUComponentPropName $parameter
            $null = $endpoint.Register(('{0}-{1}' -f $Id, $prop), $Cmdlet)
            $props[$prop] = $endpoint
        }
    }
    $props
}
