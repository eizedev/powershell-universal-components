function Register-UDEventCalendarEvent {
    <#
    .SYNOPSIS
        Registers New-UDEventCalendar's endpoints with PSU and returns their props.
    .DESCRIPTION
        One registration per endpoint: endpoints registered under the same id replace each other, and
        the component's own id is taken by PSU, so each gets the id <calendar id>-<prop>.
    .PARAMETER Bound
        New-UDEventCalendar's $PSBoundParameters.
    .PARAMETER Id
        The calendar's id.
    .PARAMETER Cmdlet
        New-UDEventCalendar's $PSCmdlet, which PSU's Endpoint.Register takes.
    .EXAMPLE
        $endpoints = Register-UDEventCalendarEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet
    .OUTPUTS
        System.Collections.Hashtable: the props of the endpoints given.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][string]$Id, [Parameter(Mandatory)][System.Management.Automation.PSCmdlet]$Cmdlet)
    $props = @{}
    foreach ($name in 'LoadEvents', 'OnEventClick', 'OnChange', 'OnCreate', 'OnDelete', 'OnAction', 'DetailContent') {
        $endpoint = $Bound[$name]
        if ($endpoint) {
            $prop = ConvertTo-UDEventCalendarPropName $name
            $null = $endpoint.Register(('{0}-{1}' -f $Id, $prop), $Cmdlet)
            $props[$prop] = $endpoint
        }
    }
    $props
}
